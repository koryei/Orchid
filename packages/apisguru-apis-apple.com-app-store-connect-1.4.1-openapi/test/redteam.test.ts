import { describe, expect, test } from "bun:test";
import { AppStoreConnectClient, AppStoreConnectError, buildUrl, redactUrl } from "../src/client";
import { MCP_TOOLS_BY_NAME, callMcpTool, isSafeJsonValue, isSafePathParam } from "../src/mcp";

const BASE = "https://api.appstoreconnect.apple.com";
const SECRET = "eyJhbGciOi.payload.sig-very-secret";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
}

function captureTransport(status = 200): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const fetchImpl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    calls.push({ url: String(input), method: init?.method ?? "GET", headers: new Headers(init?.headers) });
    return new Response(JSON.stringify({ data: { id: "ok" } }), {
      status,
      headers: { "Content-Type": "application/json" },
    });
  };
  return { fetch: fetchImpl as typeof globalThis.fetch, calls };
}

function client(fetchImpl: typeof globalThis.fetch, token = SECRET): AppStoreConnectClient {
  return new AppStoreConnectClient({ baseUrl: BASE, token, fetch: fetchImpl, maxRetries: 0, baseDelayMs: 1 });
}

/** Turns any thrown value into a readable message for assertions. */
function messageOf(thrown: unknown): string {
  return thrown instanceof Error ? thrown.message : String(thrown);
}

describe("redteam: SSRF and origin override", () => {
  test("rejects an absolute URL smuggled through a path parameter", () => {
    expect(() => buildUrl(BASE, "/v1/apps/{id}", { id: "https://evil.example/steal" })).toThrow();
    expect(() => buildUrl(BASE, "/v1/apps/{id}", { id: "//evil.example/steal" })).toThrow();
  });

  test("rejects a path template that carries its own scheme or authority", () => {
    expect(() => buildUrl(BASE, "https://evil.example/v1/apps")).toThrow();
    expect(() => buildUrl(BASE, "//evil.example/v1/apps")).toThrow();
  });

  test("rejects non-http(s) base URLs and credential-bearing origins", () => {
    expect(() => buildUrl("file:///etc/passwd", "/v1/apps")).toThrow();
    expect(() => buildUrl("gopher://evil.example", "/v1/apps")).toThrow();
    expect(() => buildUrl("https://user:pw@evil.example", "/v1/apps")).toThrow();
    expect(() => buildUrl("https://evil.example\r\nX-Injected: 1", "/v1/apps")).toThrow();
  });

  test("keeps the origin fixed for a legitimate call", () => {
    const url = new URL(buildUrl(BASE, "/v1/apps/{id}", { id: "123" }));
    expect(url.origin).toBe(BASE);
    expect(url.pathname).toBe("/v1/apps/123");
  });
});

describe("redteam: path traversal", () => {
  test.each(["../admin", "..\\admin", "%2e%2e%2fadmin", "a/../../b", "a%2Fb", "..%2f..%2fetc"])(
    "rejects traversal payload %s in buildUrl",
    (payload) => {
      expect(() => buildUrl(BASE, "/v1/apps/{id}", { id: payload })).toThrow();
    }
  );

  test("rejects traversal through the MCP tool handler without any request", async () => {
    const { fetch, calls } = captureTransport();
    const tool = MCP_TOOLS_BY_NAME.get("apps_get_instance");
    expect(tool).toBeDefined();
    expect(tool?.inputSchema.safeParse({ id: "../../v1/users" }).success).toBe(false);
    await expect(callMcpTool("apps_get_instance", { id: "../../v1/users" }, client(fetch))).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("isSafePathParam accepts ordinary opaque identifiers", () => {
    expect(isSafePathParam("1234567890")).toBe(true);
    expect(isSafePathParam("app-1")).toBe(true);
    expect(isSafePathParam("")).toBe(false);
    expect(isSafePathParam("a/b")).toBe(false);
  });
});

describe("redteam: prototype pollution", () => {
  test("rejects __proto__ and constructor keys in the query string", () => {
    const polluted = JSON.parse('{"__proto__": {"isAdmin": true}}') as Record<string, string>;
    expect(() => buildUrl(BASE, "/v1/apps", undefined, polluted)).toThrow();
    expect(() => buildUrl(BASE, "/v1/apps", undefined, { constructor: "x" })).toThrow();
    expect(({} as Record<string, unknown>).isAdmin).toBeUndefined();
  });

  test("rejects prototype keys in the MCP query schema", () => {
    const tool = MCP_TOOLS_BY_NAME.get("apps_get_collection");
    expect(tool).toBeDefined();
    const bad = JSON.parse('{"query": {"__proto__": "polluted"}}');
    expect(tool?.inputSchema.safeParse(bad).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ query: { limit: 10 } }).success).toBe(true);
  });

  test("rejects prototype keys nested inside a JSON body", () => {
    const tool = MCP_TOOLS_BY_NAME.get("apps_update_instance");
    expect(tool).toBeDefined();
    const nested = JSON.parse('{"id":"app-1","body":{"data":{"__proto__":{"polluted":1}}}}');
    expect(tool?.inputSchema.safeParse(nested).success).toBe(false);
    const clean = { data: { id: "app-1", type: "apps" } };
    expect(tool?.inputSchema.safeParse({ id: "app-1", body: clean }).success).toBe(true);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });
});

describe("redteam: CRLF and header injection", () => {
  test("rejects CR/LF inside custom and auth header values", async () => {
    const { fetch } = captureTransport();
    await expect(
      client(fetch).call("apps-get_collection", { headers: { "X-Trace": "ok\r\nX-Evil: 1" } })
    ).rejects.toThrow();
    await expect(client(fetch, "token\r\nX-Evil: 1").call("apps-get_collection")).rejects.toThrow();
  });

  test("rejects NUL and control characters in header values", async () => {
    const { fetch } = captureTransport();
    await expect(
      client(fetch).call("apps-get_collection", { headers: { "X-Trace": "ok\u0000bad" } })
    ).rejects.toThrow();
  });

  test("does not leak injected headers onto the wire", async () => {
    const { fetch, calls } = captureTransport();
    await client(fetch).call("apps-get_collection", { headers: { "X-Trace": "safe-value" } });
    expect(calls).toHaveLength(1);
    expect(calls[0]?.headers.get("X-Evil")).toBeNull();
    expect(calls[0]?.headers.get("X-Trace")).toBe("safe-value");
  });
});

describe("redteam: ReDoS and oversized payloads", () => {
  test("rejects deeply nested bodies before traversal", () => {
    let nested: unknown = "leaf";
    for (let i = 0; i < 200; i += 1) {
      nested = { child: nested };
    }
    const tool = MCP_TOOLS_BY_NAME.get("apps_update_instance");
    expect(tool?.inputSchema.safeParse({ id: "app-1", body: nested }).success).toBe(false);
    expect(isSafeJsonValue(nested)).toBe(false);
  });

  test("accepts a shallow body and tolerates cycles without hanging", () => {
    expect(isSafeJsonValue({ data: { id: "1", type: "apps" } })).toBe(true);
    const cyclic: Record<string, unknown> = { id: "1" };
    cyclic.self = cyclic;
    const startedAt = Date.now();
    expect(isSafeJsonValue(cyclic)).toBe(true);
    expect(Date.now() - startedAt).toBeLessThan(1000);
  });

  test("rejects oversized path parameters and query values quickly", () => {
    const huge = "a".repeat(300_000);
    const tool = MCP_TOOLS_BY_NAME.get("apps_get_instance");
    const startedAt = Date.now();
    expect(tool?.inputSchema.safeParse({ id: huge }).success).toBe(false);
    expect(isSafePathParam(huge)).toBe(false);
    expect(Date.now() - startedAt).toBeLessThan(1000);
  });

  test("path parameter validation runs in linear time on adversarial input", () => {
    const adversarial = `${"a".repeat(200)}${"/".repeat(200)}`;
    const startedAt = Date.now();
    expect(isSafePathParam(adversarial)).toBe(false);
    expect(Date.now() - startedAt).toBeLessThan(1000);
  });
});

describe("redteam: credential leakage and refresh races", () => {
  test("error messages redact the bearer token", async () => {
    const { fetch } = captureTransport(401);
    const caught = await client(fetch)
      .call("apps-get_collection", { query: { access_token: SECRET } })
      .catch((error: unknown) => error);
    expect(caught instanceof AppStoreConnectError).toBe(true);
    expect(messageOf(caught)).not.toContain(SECRET);
    expect(decodeURIComponent(messageOf(caught))).toContain("[redacted]");
  });

  test("redactUrl masks credential query parameters", () => {
    const redacted = redactUrl(`${BASE}/v1/apps?access_token=${SECRET}&limit=10`);
    expect(redacted).not.toContain(SECRET);
    expect(redacted).toContain("limit=10");
  });

  test("a failing token supplier never surfaces the token", async () => {
    const { fetch } = captureTransport();
    const failing = new AppStoreConnectClient({
      baseUrl: BASE,
      fetch,
      maxRetries: 0,
      getToken: () => Promise.reject(new Error(`refresh failed for Bearer ${SECRET}`)),
    });
    const caught = await failing.call("apps-get_collection").catch((error: unknown) => error);
    expect(messageOf(caught)).not.toContain(SECRET);
  });

  test("concurrent requests share exactly one token refresh", async () => {
    const { fetch, calls } = captureTransport();
    let refreshes = 0;
    const racing = new AppStoreConnectClient({
      baseUrl: BASE,
      fetch,
      maxRetries: 0,
      getToken: async () => {
        refreshes += 1;
        await new Promise((resolve) => setTimeout(resolve, 5));
        return `token-${refreshes}`;
      },
    });
    await Promise.all([
      racing.call("apps-get_collection"),
      racing.call("apps-get_collection"),
      racing.call("apps-get_collection"),
      racing.call("apps-get_collection"),
    ]);
    expect(refreshes).toBe(1);
    expect(calls).toHaveLength(4);
    for (const call of calls) {
      expect(call.headers.get("Authorization")).toBe("Bearer token-1");
    }
  });
});
