import { describe, expect, test } from "bun:test";
import {
  ApiError,
  ResourceManagementClient,
  type FetchLike,
  type JsonObject,
} from "../src/client";
import { createMcpServer, createMcpTools } from "../src/mcp";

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

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function okClient(accessToken?: string): ResourceManagementClient {
  return new ResourceManagementClient({
    fetch: mockFetch(() => json({ value: [] })).fetch,
    accessToken,
    maxRetries: 0,
  });
}

function deeplyNested(depth: number): JsonObject {
  let node: unknown = { leaf: true };
  for (let index = 0; index < depth; index += 1) {
    node = { child: node };
  }
  return node as JsonObject;
}

describe("red team: SSRF and origin override", () => {
  test("rejects base URLs that smuggle credentials or an attacker origin", () => {
    const hostile = new ResourceManagementClient({
      baseUrl: "https://management.azure.com@attacker.test",
      fetch: mockFetch(() => json({})).fetch,
    });
    expect(() => hostile.buildUrl("/subscriptions/{subscriptionId}", { subscriptionId: "s" })).toThrow(
      "Base URL must not contain credentials"
    );
    const withQuery = new ResourceManagementClient({
      baseUrl: "https://management.azure.com/?next=https://attacker.test",
      fetch: mockFetch(() => json({})).fetch,
    });
    expect(() => withQuery.buildUrl("/providers/Microsoft.Resources/operations")).toThrow(
      "Base URL must not contain a query or fragment"
    );
  });

  test("keeps every request on the pinned origin", () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new ResourceManagementClient({ fetch, baseUrl: "https://management.azure.com" });
    const url = client.buildUrl("/{resourceId}", { resourceId: "//attacker.test/x" });
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname.startsWith("/attacker.test/x")).toBe(true);
    expect(calls).toHaveLength(0);
  });
});

describe("red team: path traversal", () => {
  test("refuses dot-dot, encoded traversal, encoded slashes and backslashes", () => {
    const client = okClient();
    const attacks = [
      "../admin",
      "a/../../b",
      "%2e%2e/%2e%2e/admin",
      "a%2f..%2fb",
      "a\\..\\b",
      "a%5c..%5cb",
      "a%00b",
    ];
    for (const attack of attacks) {
      expect(() => client.buildUrl("/{resourceId}", { resourceId: attack })).toThrow(
        "Unsafe path parameter"
      );
    }
  });

  test("refuses oversized path parameters before building the URL", () => {
    const client = okClient();
    expect(() => client.buildUrl("/{resourceId}", { resourceId: "a".repeat(4096) })).toThrow(
      "Path parameter too long"
    );
  });
});

describe("red team: prototype pollution", () => {
  test("strips polluting keys from the serialized request body", async () => {
    const { fetch, calls } = mockFetch(() => json({ ok: true }));
    const client = new ResourceManagementClient({ fetch, maxRetries: 0 });
    const hostile = JSON.parse(
      '{"__proto__":{"polluted":"yes"},"constructor":{"prototype":{"polluted":"yes"}},"safe":1}'
    ) as JsonObject;
    await client.deploymentsCalculateTemplateHash(hostile);
    const sent = JSON.parse(calls[0]?.body ?? "{}") as JsonObject;
    expect(sent["safe"]).toBe(1);
    expect(Object.prototype.hasOwnProperty.call(sent, "__proto__")).toBe(false);
    expect(Object.prototype.hasOwnProperty.call(sent, "constructor")).toBe(false);
    expect(({} as Record<string, unknown>)["polluted"]).toBeUndefined();
  });

  test("ignores polluting query keys", () => {
    const client = okClient();
    const query = JSON.parse('{"__proto__":"x","constructor":"y","$top":3}') as Record<
      string,
      string | number
    >;
    const url = client.buildUrl("/subscriptions/{subscriptionId}/resourcegroups", { subscriptionId: "s" }, query);
    expect(url.searchParams.get("__proto__")).toBeNull();
    expect(url.searchParams.get("constructor")).toBeNull();
    expect(url.searchParams.get("$top")).toBe("3");
  });
});

describe("red team: CRLF and header injection", () => {
  test("refuses CRLF in custom headers, header names and the bearer token", async () => {
    const injected = new ResourceManagementClient({
      fetch: mockFetch(() => json({})).fetch,
      headers: { "X-Bad": "a\r\nInjected: 1" },
      maxRetries: 0,
    });
    await expect(injected.operationsList()).rejects.toThrow("Invalid CRLF sequence in header value");

    const badName = new ResourceManagementClient({
      fetch: mockFetch(() => json({})).fetch,
      headers: { "X Bad\r\nInjected": "1" },
      maxRetries: 0,
    });
    await expect(badName.operationsList()).rejects.toThrow("Invalid header name");

    const badToken = new ResourceManagementClient({
      fetch: mockFetch(() => json({})).fetch,
      accessToken: "tok\r\nX-Injected: 1",
      maxRetries: 0,
    });
    await expect(badToken.operationsList()).rejects.toThrow("Invalid CRLF sequence in header value");
  });
});

describe("red team: payload denial of service", () => {
  test("refuses deeply nested bodies without overflowing the stack", async () => {
    const client = new ResourceManagementClient({
      fetch: mockFetch(() => json({})).fetch,
      maxRetries: 0,
    });
    await expect(client.deploymentsCalculateTemplateHash(deeplyNested(400))).rejects.toThrow(
      "Payload too deeply nested"
    );
  });

  test("MCP schemas reject traversal, deep nesting and unknown keys", () => {
    const tools = createMcpTools(okClient());
    const byId = tools.find((tool) => tool.name === "resources_get_by_id");
    const createById = tools.find((tool) => tool.name === "resources_create_or_update_by_id");
    if (!byId || !createById) {
      throw new Error("expected tools missing");
    }
    expect(byId.inputSchema.safeParse({ resourceId: "../../etc/passwd" }).success).toBe(false);
    expect(byId.inputSchema.safeParse({ resourceId: "a".repeat(4096) }).success).toBe(false);
    expect(createById.inputSchema.safeParse({ resourceId: "/subscriptions/s", body: deeplyNested(400) }).success).toBe(false);
    expect(createById.inputSchema.safeParse({ resourceId: "/subscriptions/s", body: {}, extra: 1 }).success).toBe(false);
    expect(createById.inputSchema.safeParse({ resourceId: "/subscriptions/s", body: { ok: true } }).success).toBe(true);
  });
});

describe("red team: credential leakage and refresh races", () => {
  test("never echoes the token in a thrown error message", async () => {
    const token = "super-secret-token-value";
    const leaking: FetchLike = async () => {
      throw new Error(`socket failed while sending Bearer ${token}`);
    };
    const client = new ResourceManagementClient({ fetch: leaking, accessToken: token, maxRetries: 0 });
    const error = await client.operationsList().catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    if (error instanceof Error) {
      expect(error.message.includes(token)).toBe(false);
      expect(error.message).toContain("[redacted]");
    }
  });

  test("concurrent retries send exactly one bearer header and leak nothing", async () => {
    const token = "race-token-value";
    const seen: string[] = [];
    const { fetch } = mockFetch((_url, init, call) => {
      const header = new Headers(init?.headers).get("Authorization") ?? "";
      seen.push(header);
      return call <= 2 ? json({ error: { code: "TooManyRequests" } }, 429, { "Retry-After": "0" }) : json({ value: [] });
    });
    const client = new ResourceManagementClient({
      fetch,
      accessToken: token,
      baseDelayMs: 1,
      maxRetries: 2,
    });
    const results = await Promise.all([client.operationsList(), client.operationsList()]);
    expect(results).toHaveLength(2);
    expect(seen.length).toBeGreaterThan(0);
    for (const header of seen) {
      expect(header).toBe(`Bearer ${token}`);
      expect(header.split("Bearer").length - 1).toBe(1);
    }
  });

  test("API errors keep the token out of the message while preserving status", async () => {
    const token = "another-secret-token";
    const { fetch } = mockFetch(() => json({ error: { message: `invalid token ${token}` } }, 401));
    const client = new ResourceManagementClient({ fetch, accessToken: token, maxRetries: 0 });
    const error = await client.tagsList("sub").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(401);
      expect(error.message.includes(token)).toBe(false);
    }
  });

  test("unknown MCP tools are refused without invoking the client", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const server = createMcpServer(new ResourceManagementClient({ fetch }));
    const result = await server.callTool("__proto__", {});
    expect(result.isError).toBe(true);
    expect(calls).toHaveLength(0);
  });
});
