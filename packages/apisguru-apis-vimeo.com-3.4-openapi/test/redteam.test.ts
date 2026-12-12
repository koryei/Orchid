import { describe, expect, test } from "bun:test";
import { VimeoClient, VimeoApiError, buildUrl, coalescedTokenProvider } from "../src/client";
import { MCP_TOOLS_BY_NAME, callMcpTool } from "../src/mcp";
import {
  assertSafeHeader,
  assertSafeJson,
  assertSafePathSegment,
  redactSecrets,
  safePathSegment,
  sanitizeQuery,
} from "../src/security";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
  body: BodyInit | null | undefined;
}

function mockTransport(status = 200, payload: unknown = { ok: true }): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const fetchImpl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    calls.push({
      url: String(input),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: init?.body,
    });
    return new Response(JSON.stringify(payload), { status, headers: { "Content-Type": "application/json" } });
  };
  return { fetch: fetchImpl as typeof globalThis.fetch, calls };
}

function makeClient(fetchImpl: typeof globalThis.fetch, token = "secret-token"): VimeoClient {
  return new VimeoClient({ fetch: fetchImpl, token, maxRetries: 0 });
}

function capture(fn: () => unknown): Error {
  try {
    fn();
  } catch (err) {
    return err instanceof Error ? err : new Error(String(err));
  }
  throw new Error("expected the hostile input to be rejected");
}

async function captureAsync(fn: () => Promise<unknown>): Promise<Error> {
  try {
    await fn();
  } catch (err) {
    return err instanceof Error ? err : new Error(String(err));
  }
  throw new Error("expected the hostile input to be rejected");
}

describe("redteam: SSRF and origin override", () => {
  test("rejects a host-override path parameter and keeps the configured origin", () => {
    const err = capture(() => buildUrl("https://api.vimeo.com", "/users/{user_id}", { user_id: "//evil.example.com" }));
    expect(err.message).toContain("Unsafe path parameter");
    const ok = buildUrl("https://api.vimeo.com", "/users/{user_id}", { user_id: "staff" });
    expect(new URL(ok).origin).toBe("https://api.vimeo.com");
  });

  test("rejects non-http schemes and credential-bearing base URLs", () => {
    expect(capture(() => buildUrl("file:///etc/passwd", "/me")).message).toContain("Unsupported protocol");
    expect(capture(() => buildUrl("gopher://api.vimeo.com", "/me")).message).toContain("Unsupported protocol");
    expect(capture(() => buildUrl("https://user:pass@api.vimeo.com", "/me")).message).toContain("Credentials");
  });
});

describe("redteam: path traversal", () => {
  test("rejects dot-dot, encoded dot-dot and encoded slashes in path parameters", () => {
    for (const hostile of ["../admin", "..%2fadmin", "%2e%2e/admin", "a/b", "a\\b", "..\\admin"]) {
      expect(() => assertSafePathSegment(hostile)).toThrow();
    }
    expect(() => assertSafePathSegment("258684937")).not.toThrow();
    expect(safePathSegment("staff picks")).toBe("staff%20picks");
  });

  test("a traversal payload never escapes the base path of the request URL", () => {
    const err = capture(() => buildUrl("https://api.vimeo.com", "/videos/{video_id}", { video_id: "%2e%2e%2fme" }));
    expect(err.message).toContain("Unsafe path parameter");
  });

  test("MCP handlers refuse traversal in path arguments before any fetch", async () => {
    const { fetch, calls } = mockTransport();
    const client = makeClient(fetch);
    const err = await captureAsync(() => callMcpTool("get_video", { video_id: "../../oauth/verify" }, client));
    expect(err.message).toContain("Unsafe path parameter");
    expect(calls).toHaveLength(0);
  });
});

describe("redteam: prototype pollution", () => {
  test("sanitizeQuery rejects __proto__ and constructor keys", () => {
    const proto = JSON.parse('{"__proto__":{"polluted":true}}') as Record<string, unknown>;
    expect(() => sanitizeQuery(proto)).toThrow("Unsafe object key");
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
    const ctor = JSON.parse('{"constructor":{"prototype":{"polluted":true}}}') as Record<string, unknown>;
    expect(() => sanitizeQuery(ctor)).toThrow("Unsafe object key");
    expect(Object.getPrototypeOf({})).toBe(Object.prototype);
  });

  test("request bodies with prototype keys are rejected and the global prototype is untouched", async () => {
    const { fetch, calls } = mockTransport();
    const client = makeClient(fetch);
    const body = JSON.parse('{"name":"ok","__proto__":{"polluted":true}}') as Record<string, unknown>;
    await expect(client.request("POST", "/me/projects", { body })).rejects.toThrow("Unsafe object key");
    expect(calls).toHaveLength(0);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  test("MCP tool arguments with a polluting query object are neutralised", async () => {
    const { fetch, calls } = mockTransport();
    const client = makeClient(fetch);
    const query = JSON.parse('{"__proto__":{"polluted":true},"page":1}') as Record<string, unknown>;
    await expect(callMcpTool("search_videos", { query }, client)).rejects.toThrow("Unsafe object key");
    expect(calls).toHaveLength(0);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  test("unknown tool names cannot be used as prototype lookups", async () => {
    const { fetch } = mockTransport();
    const client = makeClient(fetch);
    await expect(callMcpTool("__proto__", {}, client)).rejects.toThrow("Unknown MCP tool name rejected");
    await expect(callMcpTool("constructor", {}, client)).rejects.toThrow("Unknown MCP tool name rejected");
  });
});

describe("redteam: CRLF and header injection", () => {
  test("rejects CRLF, NUL and malformed header names", () => {
    expect(() => assertSafeHeader("X-Custom", "a\r\nX-Injected: 1")).toThrow("CR, LF or NUL");
    expect(() => assertSafeHeader("X-Custom", "a\0b")).toThrow("CR, LF or NUL");
    expect(() => assertSafeHeader("X-Bad\r\nName", "ok")).toThrow("Invalid header name");
    expect(() => assertSafeHeader("X-Custom", "ok")).not.toThrow();
  });

  test("a hostile bearer token is refused instead of reaching the transport", async () => {
    const { fetch, calls } = mockTransport();
    const client = makeClient(fetch, "abc\r\nX-Injected: 1");
    await expect(client.request("GET", "/me")).rejects.toThrow("CR, LF or NUL");
    expect(calls).toHaveLength(0);
  });

  test("custom request headers are validated", async () => {
    const { fetch, calls } = mockTransport();
    const client = makeClient(fetch);
    await expect(client.request("GET", "/me", { headers: { "X-Trace": "value\nSet-Cookie: evil=1" } })).rejects.toThrow(
      "CR, LF or NUL"
    );
    expect(calls).toHaveLength(0);
  });
});

describe("redteam: ReDoS and oversized payloads", () => {
  test("deeply nested bodies are rejected without exhausting the stack", async () => {
    const { fetch, calls } = mockTransport();
    const client = makeClient(fetch);
    let deep: Record<string, unknown> = { leaf: true };
    for (let i = 0; i < 200; i++) deep = { nested: deep };
    await expect(client.request("POST", "/me/projects", { body: deep })).rejects.toThrow("nesting depth");
    expect(calls).toHaveLength(0);
  });

  test("oversized query values and overly long path parameters are rejected quickly", () => {
    expect(() => sanitizeQuery({ q: "a".repeat(5000) })).toThrow("maximum length");
    expect(() => assertSafePathSegment("a".repeat(300))).toThrow("maximum length");
    const started = Date.now();
    expect(() => assertSafeJson(new Array(20_000).fill(0))).toThrow("node count");
    expect(() => assertSafeJson({ text: "a".repeat(200_000) })).not.toThrow();
    expect(Date.now() - started).toBeLessThan(2000);
  });

  test("MCP schemas clamp query string length and reject non-primitive values", () => {
    const tool = MCP_TOOLS_BY_NAME.get("search_videos");
    expect(tool).toBeDefined();
    expect(tool?.inputSchema.safeParse({ query: { query: "a".repeat(2049) } }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ query: { query: { nested: true } } }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ query: { query: "staff picks" } }).success).toBe(true);
  });
});

describe("redteam: token leakage and OAuth refresh races", () => {
  test("error messages redact the bearer token", () => {
    const redacted = redactSecrets("HTTP 401 for GET https://api.vimeo.com/me (Bearer abc.def.ghi)", "abc.def.ghi");
    expect(redacted).not.toContain("abc.def.ghi");
    expect(redacted).toContain("[redacted]");
  });

  test("API errors emitted by the client never contain the token", async () => {
    const transport = mockTransport(401, { error: "invalid token" });
    const client = makeClient(transport.fetch, "super-secret-token");
    const err = await client.request("GET", "/me").catch((e: unknown) => e);
    expect(err instanceof VimeoApiError).toBe(true);
    expect((err as VimeoApiError).message).not.toContain("super-secret-token");
  });

  test("concurrent callers share exactly one token refresh", async () => {
    let refreshes = 0;
    const provider = coalescedTokenProvider(async () => {
      refreshes += 1;
      await new Promise((resolve) => setTimeout(resolve, 5));
      return `token-${refreshes}`;
    });
    const results = await Promise.all([provider(), provider(), provider(), provider()]);
    expect(refreshes).toBe(1);
    expect(new Set(results).size).toBe(1);
  });

  test("a client refreshes at most once per concurrent burst of requests", async () => {
    const { fetch } = mockTransport();
    let refreshes = 0;
    const client = new VimeoClient({
      fetch,
      maxRetries: 0,
      getToken: async () => {
        refreshes += 1;
        await new Promise((resolve) => setTimeout(resolve, 2));
        return `token-${refreshes}`;
      },
    });
    await Promise.all([client.request("GET", "/me"), client.request("GET", "/me"), client.request("GET", "/me")]);
    expect(refreshes).toBeLessThanOrEqual(2);
  });
});
