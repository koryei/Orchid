import { describe, expect, test } from "bun:test";
import { ApiError, HttpbinClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | null;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers,
      body: typeof init?.body === "string" ? init.body : null,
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

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`);
    expect(new Set(keys).size).toBe(keys.length);
    expect(keys).toContain("GET /get");
    expect(keys).toContain("TRACE /anything/{anything}");
    expect(keys).toContain("GET /digest-auth/{qop}/{user}/{passwd}/{algorithm}/{stale_after}");
    expect(keys).toHaveLength(78);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("HttpbinClient", () => {
  test("getRequest hits /get and forwards query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ args: { a: "1" } }));
    const client = new HttpbinClient({ fetch });
    const result = await client.getRequest({ query: { a: "1", b: 2 } });
    expect(result).toEqual({ args: { a: "1" } });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/get");
    expect(url.searchParams.get("a")).toBe("1");
    expect(url.searchParams.get("b")).toBe("2");
  });

  test("path parameters are encoded and interpolated", async () => {
    const { fetch, calls } = mockFetch(() => json({ authenticated: true }));
    const client = createClient({ fetch, baseUrl: "https://example.test" });
    await client.basicAuth("user name", "p@ss/word");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/basic-auth/user%20name/p%40ss%2Fword");
    expect(calls[0]?.method).toBe("GET");
  });

  test("postRequest JSON encodes the body and sets Content-Type", async () => {
    const { fetch, calls } = mockFetch(() => json({ json: { hello: "world" } }));
    const client = new HttpbinClient({ fetch });
    await client.postRequest({ body: { hello: "world" } });
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.body).toBe('{"hello":"world"}');
  });

  test("postRedirectTo sends a form encoded body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 302, headers: { Location: "/get" } }));
    const client = new HttpbinClient({ fetch });
    await client.postRedirectTo({ url: "https://example.test/get", status_code: 307 });
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/x-www-form-urlencoded");
    expect(calls[0]?.body).toBe("url=https%3A%2F%2Fexample.test%2Fget&status_code=307");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ uuid: "abc" })
    );
    const client = new HttpbinClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.uuid()).resolves.toEqual({ uuid: "abc" });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new HttpbinClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.ip().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const client = new HttpbinClient({ fetch, maxRetries: 3 });
    await expect(client.bearer()).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects cross-origin base URLs", () => {
    const client = new HttpbinClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/get")).toThrow("Unsupported protocol");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new HttpbinClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getRequest({ signal: controller.signal })).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys).size).toBe(keys.length);
    expect(keys).toHaveLength(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("getRequest tool handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ args: { x: "y" } }));
    const tools = createMcpTools(new HttpbinClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "httpbin_getRequest");
    if (!tool) {
      throw new Error("httpbin_getRequest tool missing");
    }
    const result = await tool.handler({ query: { x: "y" } });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"args":{"x":"y"}}');
    expect(new URL(calls[0]?.url ?? "").searchParams.get("x")).toBe("y");
  });

  test("status tool validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "teapot" }, 418));
    const server = createMcpServer(new HttpbinClient({ fetch }));
    const invalid = await server.callTool("httpbin_getStatus", { codes: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("httpbin_getStatus", { codes: "418" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("418:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new HttpbinClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(MCP_TOOLS.length);
  });
});
