import { describe, expect, test } from "bun:test";
import { OrchidClient, expandPath, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer } from "../src/mcp";
import { SingleFlightTokenSource, createAuthFetch } from "../src/oauth";
import {
  MAX_PAYLOAD_LENGTH,
  assertSafeHeader,
  assertSafeUrlPath,
  redact,
  sanitizeJson,
  serializeBody,
} from "../src/security";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

function mockFetch(handler: (url: URL, init: RequestInit | undefined) => Response): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    return handler(url, init);
  };
  return { fetch: fetchImpl, calls };
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
}

const scope = { subscriptionId: "subid", resourceGroupName: "rg1", virtualNetworkName: "vnet1" };
const SECRET = "sk-live-9f8e7d6c5b4a";

describe("redteam: SSRF and origin override", () => {
  test("a userinfo base URL cannot smuggle requests to another host", () => {
    const client = new OrchidClient({ baseUrl: "https://management.azure.com@evil.test" });
    expect(() => client.buildUrl("/subscriptions/subid")).toThrow("must not contain credentials");
  });

  test("protocol-relative paths cannot override the origin", () => {
    const client = new OrchidClient();
    const url = client.buildUrl("//evil.test/subscriptions/subid");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.host).toBe("management.azure.com");
  });

  test("non-http protocols are refused before any fetch happens", () => {
    for (const baseUrl of ["file:///etc/passwd", "gopher://127.0.0.1:6379", "ftp://169.254.169.254"]) {
      const client = new OrchidClient({ baseUrl });
      expect(() => client.buildUrl("/subscriptions/subid")).toThrow("Unsupported protocol");
    }
  });
});

describe("redteam: path traversal in path parameters", () => {
  test("literal traversal payloads are neutralised inside the templated segment", () => {
    for (const attack of ["../../etc/passwd", "..\\..\\windows", "../.."]) {
      const expanded = expandPath("/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}", {
        subscriptionId: attack,
        resourceGroupName: "rg1",
      });
      expect(expanded.startsWith("/subscriptions/")).toBe(true);
      expect(expanded.split("/").filter((part) => part === "..")).toHaveLength(0);
      expect(expanded).not.toContain("/etc/passwd");
    }
  });

  test("pre-encoded traversal values are refused outright", () => {
    for (const attack of ["..%2f..%2fetc", "%2e%2e%2fadmin", "%252e%252e", "a%5cb"]) {
      expect(() => expandPath("/subscriptions/{subscriptionId}", { subscriptionId: attack })).toThrow(
        "path traversal blocked"
      );
    }
  });

  test("literal dot segments and backslashes are rejected by the URL path guard", () => {
    expect(() => assertSafeUrlPath("/subscriptions/../admin")).toThrow("path traversal blocked");
    expect(() => assertSafeUrlPath("/subscriptions/..\\windows")).toThrow("path traversal blocked");
    expect(() => assertSafeUrlPath("/subscriptions/subid/virtualNetworks/vnet1")).not.toThrow();
  });

  test("refuses a pre-encoded traversal scope before calling fetch", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch });
    await expect(
      client.virtualNetworksGet({ ...scope, virtualNetworkName: "%2e%2e%2f%2e%2e%2fadmin" })
    ).rejects.toThrow("path traversal blocked");
    expect(calls).toHaveLength(0);
  });
});

describe("redteam: prototype pollution", () => {
  test("__proto__ and constructor.prototype keys are stripped from JSON input", () => {
    const hostile = JSON.parse('{"__proto__":{"polluted":true},"constructor":{"prototype":{"polluted":true}},"ok":1}');
    const clean = sanitizeJson(hostile) as Record<string, unknown>;
    expect(clean.ok).toBe(1);
    expect(Object.keys(clean)).toEqual(["ok"]);
  });

  test("a hostile request body cannot reach the wire with polluting keys", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "vnet1" }));
    const client = new OrchidClient({ fetch });
    const body = JSON.parse(
      '{"tags":{"__proto__":{"polluted":true}},"properties":{"constructor":{"prototype":{"polluted":true}}}}'
    );
    await client.virtualNetworksCreateOrUpdate(scope, body);
    const sent = calls[0]?.body ?? "{}";
    expect(sent).not.toContain("__proto__");
    expect(sent).not.toContain("prototype");
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  test("an MCP tool refuses an unknown polluting field", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("virtual_networks_list", JSON.parse('{"__proto__":{"subscriptionId":"x"}}'));
    expect(result.isError).toBe(true);
  });
});

describe("redteam: CRLF and header injection", () => {
  test("CRLF in a custom header is rejected", async () => {
    const { fetch } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch, headers: { "X-Trace": "ok\r\nX-Admin: true" } });
    await expect(client.virtualNetworksList(scope)).rejects.toThrow("CRLF");
  });

  test("CRLF in the bearer token is rejected", async () => {
    const { fetch } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch, accessToken: "abc\r\nX-Admin: true" });
    await expect(client.virtualNetworksList(scope)).rejects.toThrow("CRLF");
  });

  test("header names are validated and control characters refused", () => {
    expect(() => assertSafeHeader("X Bad Name", "value")).toThrow("Invalid header name");
    expect(() => assertSafeHeader("X-Test", "value\u0000")).toThrow("CRLF");
    expect(assertSafeHeader("X-Test", "safe-value")).toBe("safe-value");
  });
});

describe("redteam: ReDoS and resource exhaustion", () => {
  test("an oversized identifier is rejected by the bounded schema", () => {
    const tool = MCP_TOOLS[0];
    if (!tool) {
      throw new Error("no MCP tool");
    }
    const started = performance.now();
    const parsed = tool.inputSchema.safeParse({ subscriptionId: "a".repeat(200_000) });
    expect(parsed.success).toBe(false);
    expect(performance.now() - started).toBeLessThan(500);
  });

  test("deeply nested tool input is refused without blowing the stack", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    let nested = "{}";
    for (let i = 0; i < 5_000; i += 1) {
      nested = `{"a":${nested}}`;
    }
    const result = await server.callTool("virtual_networks_create_or_update", JSON.parse(nested));
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("nesting too deep");
  });

  test("an oversized body is refused before serialisation", () => {
    const huge = { tags: { blob: "x".repeat(MAX_PAYLOAD_LENGTH + 1) } };
    expect(() => serializeBody(huge)).toThrow("Payload too large");
  });
});

describe("redteam: token leakage and OAuth refresh race", () => {
  test("redact strips bearer tokens and api keys from messages", () => {
    const message = `401 unauthorized for Authorization: Bearer ${SECRET} and api_key=${SECRET}`;
    const safe = redact(message);
    expect(safe).not.toContain(SECRET);
    expect(safe).toContain("[REDACTED]");
  });

  test("a token provider failure never echoes the credential", async () => {
    const source = new SingleFlightTokenSource(
      async () => {
        throw new Error(`refresh failed for ${SECRET}`);
      },
      { initialToken: SECRET }
    );
    const error = await source.refresh().catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    expect(error instanceof Error ? error.message : "").not.toContain(SECRET);
  });

  test("concurrent 401s share one refresh and never leak the stale token", async () => {
    let calls = 0;
    const tokens = new SingleFlightTokenSource(
      async () => {
        calls += 1;
        await new Promise((resolve) => setTimeout(resolve, 5));
        return `fresh-${calls}`;
      },
      { initialToken: "stale" }
    );
    const sent: string[] = [];
    const base: FetchLike = async (_input, init) => {
      const auth = new Headers(init?.headers).get("Authorization") ?? "";
      sent.push(auth);
      return auth === "Bearer fresh-1" ? json({ ok: true }) : json({ message: "expired" }, 401);
    };
    const authFetch = createAuthFetch(base, tokens);
    const responses = await Promise.all([authFetch("https://api.test/a"), authFetch("https://api.test/b")]);
    expect(responses.map((r) => r.status)).toEqual([200, 200]);
    expect(calls).toBe(1);
    expect(sent.filter((value) => value === "Bearer fresh-1")).toHaveLength(2);
  });

  test("a second 401 after refresh stops instead of looping", async () => {
    let requests = 0;
    const tokens = new SingleFlightTokenSource(async () => "rotated", { initialToken: "first" });
    const base: FetchLike = async () => {
      requests += 1;
      return json({ message: "unauthorized" }, 401);
    };
    const response = await createAuthFetch(base, tokens)("https://api.test/a");
    expect(response.status).toBe(401);
    expect(requests).toBe(2);
  });
});
