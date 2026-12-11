import { describe, expect, test } from "bun:test";
import {
  HttpbinClient,
  TokenRefresher,
  assertSafeHeader,
  assertSafeSegment,
  isDangerousKey,
  redact,
  safeEntries,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

function recordingFetch(response: () => Response): { fetch: FetchLike; urls: string[] } {
  const urls: string[] = [];
  const fetchImpl: FetchLike = async (input) => {
    urls.push(String(input));
    return response();
  };
  return { fetch: fetchImpl, urls };
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

describe("redteam: SSRF and origin override", () => {
  test("absolute path parameters cannot override the target host", async () => {
    const { fetch, urls } = recordingFetch(() => json({}));
    const client = new HttpbinClient({ fetch, baseUrl: "https://httpbin.org" });
    expect(() => client.getAnythingParam("https://evil.test/steal")).toThrow("Unsafe path parameter");
    expect(() => client.getAnythingParam("//evil.test/steal")).not.toThrow();
    await client.getAnythingParam("//evil.test/steal");
    expect(new URL(urls[0] ?? "").host).toBe("httpbin.org");
  });

  test("protocol smuggling through the base URL is rejected", () => {
    const client = new HttpbinClient({ baseUrl: "file:///etc/passwd" });
    expect(() => client.buildUrl("/get")).toThrow(/Unsupported protocol|SSRF blocked/);
  });

  test("userinfo credentials in the base URL never reach the request", () => {
    const client = new HttpbinClient({ baseUrl: "https://user:secret@httpbin.org" });
    expect(() => client.buildUrl("/get")).toThrow("Credentials in URL blocked");
  });
});

describe("redteam: path traversal", () => {
  test("raw, encoded and double-encoded traversal segments are blocked", () => {
    for (const payload of ["../../etc/passwd", "..%2f..%2fetc", "%252e%252e%252fetc", "..\\..\\windows"]) {
      expect(() => assertSafeSegment("anything", payload)).toThrow("Path traversal blocked");
    }
  });

  test("traversal via the endpoint path is rejected before any fetch", async () => {
    const { fetch, urls } = recordingFetch(() => json({}));
    const client = new HttpbinClient({ fetch });
    await expect(client.request("GET", "/anything/../../admin")).rejects.toThrow("Path traversal blocked");
    expect(urls).toHaveLength(0);
  });

  test("path parameters with encoded slashes are percent-encoded, not treated as separators", async () => {
    const { fetch, urls } = recordingFetch(() => json({}));
    const client = new HttpbinClient({ fetch });
    await client.getAnythingParam("a/b");
    const url = new URL(urls[0] ?? "");
    expect(url.pathname).toBe("/anything/a%2Fb");
  });
});

describe("redteam: prototype pollution", () => {
  test("dangerous keys are filtered from query and header maps", () => {
    const entries = safeEntries(JSON.parse('{"__proto__":{"polluted":true},"constructor":{"x":1},"ok":"v"}'));
    expect(entries).toHaveLength(1);
    expect(entries[0]?.[0]).toBe("ok");
    expect(isDangerousKey("__proto__")).toBe(true);
    expect(isDangerousKey("prototype")).toBe(true);
  });

  test("polluted query payloads do not pollute Object.prototype", async () => {
    const { fetch, urls } = recordingFetch(() => json({}));
    const client = new HttpbinClient({ fetch });
    const query = JSON.parse('{"__proto__":{"polluted":"yes"},"constructor":{"polluted":"yes"},"safe":"1"}');
    await client.getRequest({ query });
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
    const url = new URL(urls[0] ?? "");
    expect(url.searchParams.get("safe")).toBe("1");
    expect(url.searchParams.has("__proto__")).toBe(false);
  });

  test("MCP schemas reject prototype-polluting record keys", () => {
    const tool = MCP_TOOLS.find((entry) => entry.name === "httpbin_getRequest");
    if (!tool) throw new Error("httpbin_getRequest tool missing");
    const hostile = JSON.parse('{"query":{"__proto__":"boom"}}');
    expect(tool.inputSchema.safeParse(hostile).success).toBe(false);
    expect(tool.inputSchema.safeParse({ query: { normal: "ok" } }).success).toBe(true);
  });
});

describe("redteam: CRLF and header injection", () => {
  test("CRLF sequences in header values are rejected", () => {
    expect(() => assertSafeHeader("X-Test", "value\r\nX-Injected: 1")).toThrow("Invalid CRLF");
    expect(() => assertSafeHeader("X-Test", "value\nX-Injected: 1")).toThrow("Invalid CRLF");
    expect(() => assertSafeHeader("Bad Name", "value")).toThrow("Invalid header name");
  });

  test("injected headers never reach fetch", async () => {
    const { fetch, urls } = recordingFetch(() => json({}));
    const client = new HttpbinClient({ fetch });
    await expect(client.bearer({ headers: { Authorization: "Bearer token\r\nX-Evil: 1" } })).rejects.toThrow(
      "Invalid CRLF"
    );
    expect(urls).toHaveLength(0);
  });
});

describe("redteam: ReDoS and payload denial of service", () => {
  test("oversized MCP strings are rejected quickly by bounded schemas", () => {
    const tool = MCP_TOOLS.find((entry) => entry.name === "httpbin_getStatus");
    if (!tool) throw new Error("httpbin_getStatus tool missing");
    const started = performance.now();
    const result = tool.inputSchema.safeParse({ codes: "9".repeat(100_000) });
    const elapsed = performance.now() - started;
    expect(result.success).toBe(false);
    expect(elapsed).toBeLessThan(250);
  });

  test("deeply nested JSON bodies are rejected by the depth cap", () => {
    const tool = MCP_TOOLS.find((entry) => entry.name === "httpbin_postAnything");
    if (!tool) throw new Error("httpbin_postAnything tool missing");
    let nested: unknown = "leaf";
    for (let i = 0; i < 64; i += 1) nested = [nested];
    expect(tool.inputSchema.safeParse({ body: nested }).success).toBe(false);
    expect(tool.inputSchema.safeParse({ body: { a: [1, 2] } }).success).toBe(true);
  });

  test("oversized and deeply nested JSON responses are rejected during decoding", async () => {
    const huge = new HttpbinClient({
      fetch: async () => json({ payload: "x".repeat(2048) }),
      maxBodyBytes: 64,
      maxRetries: 0,
    });
    await expect(huge.json()).rejects.toThrow("exceeds 64 bytes");
    const deep = new HttpbinClient({
      fetch: async () => new Response("[[[[[[[[[[1]]]]]]]]]]", { headers: { "Content-Type": "application/json" } }),
      maxDepth: 4,
      maxRetries: 0,
    });
    await expect(deep.json()).rejects.toThrow("nesting exceeds 4");
  });
});

describe("redteam: credential leakage and OAuth refresh races", () => {
  test("redact strips bearer, basic and query-string secrets", () => {
    const text = redact("Authorization: Bearer supersecrettoken123 password=hunter2hunter2");
    expect(text).not.toContain("supersecrettoken123");
    expect(text).not.toContain("hunter2hunter2");
    expect(text).toContain("[REDACTED]");
  });

  test("error bodies are redacted before reaching the caller", async () => {
    const client = new HttpbinClient({
      fetch: async () => json({ Authorization: "Bearer leaked-token-value" }, 401),
      maxRetries: 0,
    });
    const error = await client.bearer().catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    expect(String((error as { body?: unknown }).body)).not.toContain("leaked-token-value");
    expect(String((error as { body?: unknown }).body)).toContain("[REDACTED]");
  });

  test("concurrent refreshes collapse into a single in-flight request", async () => {
    let calls = 0;
    const refresher = new TokenRefresher(async () => {
      calls += 1;
      await new Promise((resolve) => setTimeout(resolve, 5));
      return "fresh-token-abc";
    });
    const tokens = await Promise.all([refresher.get(), refresher.get(), refresher.get(), refresher.get()]);
    expect(tokens).toEqual(["fresh-token-abc", "fresh-token-abc", "fresh-token-abc", "fresh-token-abc"]);
    expect(calls).toBe(1);
    expect(refresher.refreshes).toBe(1);
    refresher.invalidate();
    expect(refresher.peek()).toBeNull();
  });

  test("a failed refresh resets state and never leaks the secret", async () => {
    let attempts = 0;
    const refresher = new TokenRefresher(async () => {
      attempts += 1;
      throw new Error("refresh rejected for Bearer top-secret-token");
    });
    const error = await refresher.get().catch((err: unknown) => err);
    expect(attempts).toBe(1);
    expect(String(error)).not.toContain("top-secret-token");
    await expect(refresher.get()).rejects.toThrow("Token refresh failed");
    expect(attempts).toBe(2);
  });

  test("MCP tool errors are redacted and bounded", async () => {
    const tools = createMcpTools(
      new HttpbinClient({
        fetch: async () => json({ detail: "Bearer super-secret-mcp-token" }, 403),
        maxRetries: 0,
      })
    );
    const tool = tools.find((entry) => entry.name === "httpbin_json");
    if (!tool) throw new Error("httpbin_json tool missing");
    const result = await tool.handler({});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text ?? "").not.toContain("super-secret-mcp-token");
  });

  test("MCP server rejects path traversal through a path parameter", async () => {
    const server = createMcpServer(new HttpbinClient({ fetch: async () => json({}), maxRetries: 0 }));
    const result = await server.callTool("httpbin_getAnythingParam", { anything: "..%2f..%2fadmin" });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text ?? "").toContain("Path traversal blocked");
  });
});
