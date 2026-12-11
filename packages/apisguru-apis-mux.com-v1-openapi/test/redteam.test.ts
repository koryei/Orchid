import { describe, expect, test } from "bun:test";
import { MuxApiError, MuxClient, buildUrl, serializeBody } from "../src/client";
import { assertSafeBody } from "../src/guard";
import { MCP_TOOLS_BY_NAME, callMcpTool } from "../src/mcp";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
  body: BodyInit | null | undefined;
}

type Responder = (call: RecordedCall, index: number) => Response | Promise<Response>;

/** Records every request so assertions can inspect the sanitized result. */
function mockTransport(responder: Responder): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const fetchImpl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const call: RecordedCall = {
      url: String(input),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: init?.body,
    };
    calls.push(call);
    return responder(call, calls.length - 1);
  };
  return { fetch: fetchImpl as typeof globalThis.fetch, calls };
}

function jsonResponse(status: number, payload: unknown): Response {
  return new Response(JSON.stringify(payload), { status, headers: { "Content-Type": "application/json" } });
}

function makeClient(
  fetchImpl: typeof globalThis.fetch,
  extra: Partial<ConstructorParameters<typeof MuxClient>[0]> = {}
): MuxClient {
  return new MuxClient({
    baseUrl: "https://api.mux.com",
    tokenId: "token-id",
    tokenSecret: "super-secret-value",
    fetch: fetchImpl,
    maxRetries: 0,
    baseDelayMs: 1,
    ...extra,
  });
}

/** Serialized issues of a failed parse, or an empty string when it passed. */
function issuesOf(result: { success: boolean; error?: { issues: unknown } } | undefined): string {
  if (!result || result.success) return "";
  return JSON.stringify(result.error?.issues ?? []);
}

describe("redteam: SSRF and origin override", () => {
  test("refuses a base URL carrying an origin override in its authority", () => {
    expect(() => buildUrl("https://api.mux.com@evil.example", "/video/v1/assets")).toThrow();
  });

  test("refuses embedded credentials and non-http protocols in the base URL", () => {
    expect(() => buildUrl("https://user:pass@api.mux.com", "/video/v1/assets")).toThrow("must not embed credentials");
    expect(() => buildUrl("file:///etc/passwd", "/video/v1/assets")).toThrow("Unsupported protocol");
    expect(() => buildUrl("gopher://api.mux.com", "/video/v1/assets")).toThrow("Unsupported protocol");
  });

  test("keeps every resolved request on the configured origin", () => {
    const url = new URL(buildUrl("https://api.mux.com", "/video/v1/assets", undefined, { next: "https://evil.example" }));
    expect(url.origin).toBe("https://api.mux.com");
    expect(url.hostname).toBe("api.mux.com");
    expect(url.searchParams.get("next")).toBe("https://evil.example");
  });
});

describe("redteam: path traversal", () => {
  const payloads = ["../admin", "..%2fadmin", "%2e%2e/admin", "a/../../b", "..\\windows", "a%5cb"];

  test("refuses raw, encoded and backslash traversal in path parameters", () => {
    for (const payload of payloads) {
      expect(() => buildUrl("https://api.mux.com", "/video/v1/assets/{ASSET_ID}", { ASSET_ID: payload })).toThrow();
    }
  });

  test("refuses NUL, CRLF and oversized path parameters", () => {
    expect(() => buildUrl("https://api.mux.com", "/video/v1/assets/{ASSET_ID}", { ASSET_ID: "a\u0000b" })).toThrow();
    expect(() => buildUrl("https://api.mux.com", "/video/v1/assets/{ASSET_ID}", { ASSET_ID: "a\r\nHost: evil" })).toThrow();
    expect(() => buildUrl("https://api.mux.com", "/video/v1/assets/{ASSET_ID}", { ASSET_ID: "x".repeat(2048) })).toThrow();
  });

  test("the MCP get_asset tool refuses a traversal asset id before any request", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, {}));
    const client = makeClient(fetch);
    await expect(callMcpTool("get_asset", { asset_id: "../../system/v1/signing-keys" }, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });
});

describe("redteam: prototype pollution", () => {
  test("refuses __proto__ and constructor keys in the JSON body", () => {
    const polluted = JSON.parse('{"__proto__":{"admin":true}}');
    expect(() => serializeBody(polluted)).toThrow();
    const nested = JSON.parse('{"a":{"constructor":{"prototype":{"admin":true}}}}');
    expect(() => serializeBody(nested)).toThrow();
    expect(({} as Record<string, unknown>).admin).toBeUndefined();
  });

  test("refuses prototype-polluting query parameter names", () => {
    const query = JSON.parse('{"__proto__":"x"}') as Record<string, string>;
    expect(() => buildUrl("https://api.mux.com", "/video/v1/assets", undefined, query)).toThrow();
  });

  test("the MCP body schema rejects polluting keys without mutating Object.prototype", () => {
    const tool = MCP_TOOLS_BY_NAME.get("create_asset");
    expect(tool).toBeDefined();
    const result = tool?.inputSchema.safeParse(JSON.parse('{"body":{"__proto__":{"pwned":1}}}'));
    expect(result?.success).toBe(false);
    expect(({} as Record<string, unknown>).pwned).toBeUndefined();
  });
});

describe("redteam: header and CRLF injection", () => {
  test("refuses CRLF in custom header values", async () => {
    const { fetch } = mockTransport(() => jsonResponse(200, {}));
    const client = makeClient(fetch, { headers: { "X-Trace": "ok\r\nX-Injected: 1" } });
    await expect(client.request("GET", "/video/v1/assets")).rejects.toThrow();
  });

  test("neutralises CRLF smuggled through credentials into the Authorization header", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, {}));
    const client = makeClient(fetch, { tokenSecret: "secret\r\nX-Injected: 1" });
    await client.request("GET", "/video/v1/assets");
    const auth = calls[0]?.headers.get("Authorization") ?? "";
    expect(auth).not.toContain("\r");
    expect(auth).not.toContain("\n");
    expect(calls[0]?.headers.get("X-Injected")).toBeNull();
  });

  test("refuses invalid header names", async () => {
    const { fetch } = mockTransport(() => jsonResponse(200, {}));
    const client = makeClient(fetch, { headers: { "Bad Header": "1" } });
    await expect(client.request("GET", "/video/v1/assets")).rejects.toThrow();
  });
});

describe("redteam: ReDoS and payload denial of service", () => {
  test("refuses deeply nested bodies", () => {
    let deep: unknown = "leaf";
    for (let i = 0; i < 64; i++) deep = { a: deep };
    expect(() => assertSafeBody(deep)).toThrow();
  });

  test("refuses cyclic bodies", () => {
    const cyclic: Record<string, unknown> = {};
    cyclic.self = cyclic;
    expect(() => serializeBody(cyclic)).toThrow();
  });

  test("the MCP query schema bounds key count and value length in linear time", () => {
    const tool = MCP_TOOLS_BY_NAME.get("list_assets");
    expect(tool).toBeDefined();
    const many: Record<string, string> = {};
    for (let i = 0; i < 128; i++) many[`k${i}`] = "v";
    expect(tool?.inputSchema.safeParse({ query: many }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ query: { limit: "9".repeat(8192) } }).success).toBe(false);
    const huge: Record<string, string> = {};
    huge["a".repeat(4096)] = "b".repeat(4096);
    const started = Date.now();
    expect(tool?.inputSchema.safeParse({ query: huge }).success).toBe(false);
    expect(Date.now() - started).toBeLessThan(1000);
  });
});

describe("redteam: token leakage and refresh races", () => {
  test("error messages never contain the token secret", async () => {
    const { fetch } = mockTransport(() => jsonResponse(401, { error: "unauthorized" }));
    const client = makeClient(fetch);
    const err = await client.request("GET", "/video/v1/assets").catch((e: unknown) => e);
    expect(err instanceof MuxApiError).toBe(true);
    const message = (err as MuxApiError).message;
    expect(message).not.toContain("super-secret-value");
    expect(message).not.toContain(btoa("token-id:super-secret-value"));
  });

  test("concurrent requests coalesce into a single credential refresh", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, {}));
    let refreshes = 0;
    const client = new MuxClient({
      fetch,
      maxRetries: 0,
      getCredentials: async () => {
        refreshes += 1;
        await new Promise((resolve) => setTimeout(resolve, 5));
        return { tokenId: `id-${refreshes}`, tokenSecret: `secret-${refreshes}` };
      },
    });
    await Promise.all(Array.from({ length: 8 }, () => client.request("GET", "/video/v1/assets")));
    expect(refreshes).toBe(1);
    const auth = new Set(calls.map((call) => call.headers.get("Authorization")));
    expect(auth.size).toBe(1);
    expect([...auth][0]).toBe(`Basic ${btoa("id-1:secret-1")}`);
  });

  test("MCP validation errors do not echo the supplied identifier", () => {
    const tool = MCP_TOOLS_BY_NAME.get("get_asset");
    const supplied = "x".repeat(4096);
    const parsed = tool?.inputSchema.safeParse({ asset_id: supplied });
    expect(parsed?.success).toBe(false);
    expect(issuesOf(parsed)).not.toContain("x".repeat(64));
  });
});
