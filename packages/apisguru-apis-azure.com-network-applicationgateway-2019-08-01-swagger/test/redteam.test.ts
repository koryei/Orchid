import { describe, expect, test } from "bun:test";
import { OrchidClient, createClient, type FetchLike } from "../src/client";
import { createMcpServer } from "../src/mcp";
import {
  assertHeaderName,
  assertHeaderValue,
  assertSafePayload,
  encodePathSegment,
  safeAssign,
} from "../src/security";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    return handler(url, init, calls.length);
  };
  return { fetch: fetchImpl, calls };
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
}

const SUB = "sub-id";
const RG = "rg1";
const GW = "appgw";
const SECRET = "super-secret-token-value";

function deepPayload(depth: number): unknown {
  let payload: unknown = "leaf";
  for (let i = 0; i < depth; i += 1) {
    payload = { nested: payload };
  }
  return payload;
}

describe("red team: SSRF and origin override", () => {
  test("absolute URL and protocol-relative paths are refused", () => {
    const client = new OrchidClient();
    expect(() => client.buildUrl("https://evil.test/steal")).toThrow("Invalid endpoint path");
    expect(() => client.buildUrl("//evil.test/steal")).toThrow("Invalid endpoint path");
    expect(() => client.buildUrl("/\\evil.test/steal")).toThrow("Invalid endpoint path");
  });

  test("base URL credentials and non-http protocols are refused", () => {
    expect(() => new OrchidClient({ baseUrl: "https://user:pw@management.azure.com" }).buildUrl("/x")).toThrow(
      "must not contain credentials"
    );
    expect(() => new OrchidClient({ baseUrl: "file:///etc/passwd" }).buildUrl("/x")).toThrow();
    expect(() => new OrchidClient({ baseUrl: "https://management.azure.com" }).buildUrl("/x")).not.toThrow();
  });

  test("query parameters cannot override the pinned origin", () => {
    const url = new OrchidClient().buildUrl("/subscriptions/x/providers/Microsoft.Network/applicationGateways", {
      "api-version": "2019-08-01",
      next: "https://evil.test/callback",
    });
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.searchParams.get("next")).toBe("https://evil.test/callback");
  });
});

describe("red team: path traversal", () => {
  test("parent-directory payloads are rejected before the request", () => {
    const client = new OrchidClient();
    for (const hostile of ["../../secrets", "..%2f..%2fsecrets", "%2e%2e%2fsecrets", "a/../../b", "..\\windows"]) {
      expect(() => client.list({ subscriptionId: SUB, resourceGroupName: hostile })).toThrow(
        "Path traversal rejected"
      );
    }
  });

  test("encoded slashes stay inside one path segment", () => {
    expect(encodePathSegment("rg one", "resourceGroupName")).toBe("rg%20one");
    expect(encodePathSegment("rg.one", "resourceGroupName")).toBe("rg.one");
    expect(() => encodePathSegment("rg%2Fother", "resourceGroupName")).toThrow("Path traversal rejected");
    expect(() => encodePathSegment("rg%252Fother", "resourceGroupName")).toThrow("Path traversal rejected");
    expect(() => encodePathSegment("%252e%252e%252fsecrets", "resourceGroupName")).toThrow(
      "Path traversal rejected"
    );
    expect(() => encodePathSegment("a/b", "resourceGroupName")).toThrow("Path traversal rejected");
    expect(() => encodePathSegment(".", "resourceGroupName")).toThrow("Path traversal rejected");
    expect(() => encodePathSegment("", "resourceGroupName")).toThrow("Missing required path parameter");
  });
});

describe("red team: prototype pollution", () => {
  test("polluting keys in params are dropped, never merged", () => {
    const hostile = JSON.parse('{"subscriptionId":"sub-id","__proto__":{"polluted":true},"constructor":{"x":1}}');
    const cleaned = safeAssign(hostile as Record<string, unknown>);
    expect(Object.keys(cleaned)).toEqual(["subscriptionId"]);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  test("polluting keys in a request body are refused", () => {
    const hostile = JSON.parse('{"name":"gw","__proto__":{"isAdmin":true}}');
    expect(() => assertSafePayload(hostile)).toThrow("Unsafe key rejected: __proto__");
    expect(({} as Record<string, unknown>).isAdmin).toBeUndefined();
    expect(() => assertSafePayload({ constructor: { prototype: { x: 1 } } })).toThrow("Unsafe key rejected");
    expect(() => assertSafePayload({ ok: true, nested: [{ fine: 1 }] })).not.toThrow();
  });

  test("createOrUpdate refuses a polluting body without calling fetch", () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    const body = JSON.parse('{"name":"gw","__proto__":{"isAdmin":true}}');
    expect(() =>
      client.createOrUpdate({
        subscriptionId: SUB,
        resourceGroupName: RG,
        applicationGatewayName: GW,
        body: body as unknown as never,
      })
    ).toThrow("Unsafe key rejected");
    expect(calls).toHaveLength(0);
  });

  test("MCP schema refuses a polluting tags map", () => {
    const tool = createMcpServer(new OrchidClient()).tools.find((entry) => entry.name === "update_tags");
    if (!tool) {
      throw new Error("update_tags tool missing");
    }
    const hostile = JSON.parse(
      '{"subscriptionId":"sub-id","resourceGroupName":"rg1","applicationGatewayName":"gw","tags":{"__proto__":"x"}}'
    );
    const refused = tool.inputSchema.safeParse(hostile);
    expect(refused.success).toBe(false);
    if (!refused.success) {
      expect(refused.error.issues.some((issue) => issue.message.includes("unsafe key"))).toBe(true);
    }
    const accepted = tool.inputSchema.safeParse({
      subscriptionId: SUB,
      resourceGroupName: RG,
      applicationGatewayName: GW,
      tags: { env: "test" },
    });
    expect(accepted.success).toBe(true);
  });
});

describe("red team: CRLF and header injection", () => {
  test("CRLF in auth or custom headers is refused", () => {
    expect(() => assertHeaderValue("token\r\nX-Injected: 1")).toThrow("Invalid CRLF sequence");
    expect(() => assertHeaderValue("token%0d%0aX-Injected: 1")).toThrow("Invalid CRLF sequence");
    expect(() => new OrchidClient({ accessToken: `${SECRET}\r\nX-Injected: 1` })).toThrow("Invalid CRLF sequence");
    expect(() => new OrchidClient({ headers: { "X-Trace": "ok\nX-Injected: 1" } })).toThrow("Invalid CRLF sequence");
    expect(() => assertHeaderName("X-Trace\r\nX-Injected")).toThrow("Invalid header name");
    expect(() => assertHeaderName("X Trace")).toThrow("Invalid header name");
  });

  test("a hostile token never reaches the wire", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = createClient({ fetch, accessToken: "clean-token" });
    await client.listAll({ subscriptionId: SUB });
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer clean-token");
    expect(calls[0]?.headers.get("X-Injected")).toBeNull();
  });
});

describe("red team: ReDoS and denial of service", () => {
  test("deeply nested payloads are refused without exhausting the stack", () => {
    expect(() => assertSafePayload(deepPayload(64))).toThrow("too deeply nested");
    expect(() => assertSafePayload(deepPayload(3))).not.toThrow();
  });

  test("oversized strings and circular payloads are refused", () => {
    expect(() => assertSafePayload({ big: "a".repeat(10_000) })).toThrow("Input too long");
    const cyclic: Record<string, unknown> = { name: "gw" };
    cyclic.self = cyclic;
    expect(() => assertSafePayload(cyclic)).toThrow("circular reference");
  });

  test("MCP schemas finish quickly on a pathological input", () => {
    const tool = createMcpServer(new OrchidClient()).tools.find((entry) => entry.name === "create_or_update");
    if (!tool) {
      throw new Error("create_or_update tool missing");
    }
    const started = Date.now();
    const result = tool.inputSchema.safeParse({
      subscriptionId: "a".repeat(5000),
      resourceGroupName: RG,
      applicationGatewayName: GW,
      body: { name: "gw", properties: deepPayload(80) },
    });
    expect(result.success).toBe(false);
    expect(Date.now() - started).toBeLessThan(1000);
  });
});

describe("red team: credential leakage and refresh races", () => {
  test("an echoed token is redacted from the error surfaced to the caller", async () => {
    const { fetch } = mockFetch(() => json({ code: "Unauthorized", message: `bad token ${SECRET}` }, 401));
    const server = createMcpServer(new OrchidClient({ fetch, accessToken: SECRET }));
    const result = await server.callTool("list_all", { subscriptionId: SUB });
    const text = result.content[0]?.text ?? "";
    expect(result.isError).toBe(true);
    expect(text).toContain("401:");
    expect(text).not.toContain(SECRET);
    expect(text).toContain("[REDACTED]");
  });

  test("an echoed token is redacted from ApiError.body", async () => {
    const { fetch } = mockFetch(() =>
      json({ authorization: `Bearer ${SECRET}`, detail: `leaked ${SECRET}` }, 400)
    );
    const client = new OrchidClient({ fetch, accessToken: SECRET, maxRetries: 0 });
    const error = await client.listAll({ subscriptionId: SUB }).catch((err: unknown) => err);
    const serialized = JSON.stringify(error);
    expect(serialized).not.toContain(SECRET);
    expect(serialized).toContain("[REDACTED]");
  });

  test("concurrent calls share exactly one token refresh", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    let issued = 0;
    const client = new OrchidClient({
      fetch,
      tokenProvider: async () => {
        issued += 1;
        await new Promise((resolve) => setTimeout(resolve, 5));
        return `token-${issued}`;
      },
    });
    await Promise.all([
      client.listAll({ subscriptionId: SUB }),
      client.listAll({ subscriptionId: SUB }),
      client.listAll({ subscriptionId: SUB }),
      client.listAll({ subscriptionId: SUB }),
      client.listAll({ subscriptionId: SUB }),
      client.listAll({ subscriptionId: SUB }),
    ]);
    expect(issued).toBe(1);
    expect(calls).toHaveLength(6);
    expect(new Set(calls.map((call) => call.headers.get("Authorization")))).toEqual(new Set(["Bearer token-1"]));
    client.invalidateToken();
    await client.listAll({ subscriptionId: SUB });
    expect(issued).toBe(2);
  });
});
