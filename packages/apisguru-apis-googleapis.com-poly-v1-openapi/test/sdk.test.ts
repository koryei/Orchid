import { describe, expect, test } from "bun:test";
import {
  ApiError,
  PolyClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools, toolNameFor } from "../src/mcp";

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
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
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

const BASE = "https://poly.googleapis.com";

describe("endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS).toHaveLength(4);
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`).sort()).toEqual([
      "GET /v1/assets",
      "GET /v1/{name}",
      "GET /v1/{name}/assets",
      "GET /v1/{name}/likedassets",
    ]);
  });
});

describe("PolyClient", () => {
  test("listAssets forwards filters as query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ assets: [], totalSize: 0 }));
    const client = new PolyClient({ fetch });
    const result = await client.listAssets({
      category: "animals",
      curated: true,
      format: "OBJ",
      keywords: "dragon castle",
      maxComplexity: "MEDIUM",
      orderBy: "NEWEST",
      pageSize: 5,
      pageToken: "token-1",
    });
    expect(result).toEqual({ assets: [], totalSize: 0 });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe(BASE);
    expect(url.pathname).toBe("/v1/assets");
    expect(url.searchParams.get("category")).toBe("animals");
    expect(url.searchParams.get("curated")).toBe("true");
    expect(url.searchParams.get("format")).toBe("OBJ");
    expect(url.searchParams.get("keywords")).toBe("dragon castle");
    expect(url.searchParams.get("maxComplexity")).toBe("MEDIUM");
    expect(url.searchParams.get("orderBy")).toBe("NEWEST");
    expect(url.searchParams.get("pageSize")).toBe("5");
    expect(url.searchParams.get("pageToken")).toBe("token-1");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getAsset encodes the resource name path parameter", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "assets/123" }));
    const client = createClient({ fetch, accessToken: "oauth-token" });
    const asset = await client.getAsset("assets/123");
    expect(asset).toEqual({ name: "assets/123" });
    expect(calls[0]?.url).toBe(`${BASE}/v1/assets/123`);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer oauth-token");
  });

  test("listUserAssets and listLikedAssets hit their own paths", async () => {
    const { fetch, calls } = mockFetch(() => json({ userAssets: [] }));
    const client = new PolyClient({ fetch });
    await client.listUserAssets("me", { visibility: "PRIVATE", pageSize: 3 });
    await client.listLikedAssets("me", { orderBy: "LIKED_TIME" });
    expect(calls[0]?.url.startsWith(`${BASE}/v1/me/assets?`)).toBe(true);
    expect(new URL(calls[0]?.url ?? "").searchParams.get("visibility")).toBe("PRIVATE");
    expect(calls[1]?.url.startsWith(`${BASE}/v1/me/likedassets?`)).toBe(true);
    expect(new URL(calls[1]?.url ?? "").searchParams.get("orderBy")).toBe("LIKED_TIME");
  });

  test("apiKey is sent as the key query parameter", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new PolyClient({ fetch, apiKey: "secret-key" });
    await client.getAsset("assets/1");
    expect(new URL(calls[0]?.url ?? "").searchParams.get("key")).toBe("secret-key");
  });

  test("call() dispatches by operation id and rejects unknown operations", async () => {
    const { fetch, calls } = mockFetch(() => json({ ok: true }));
    const client = new PolyClient({ fetch });
    await client.call("poly.assets.list", { query: { pageSize: 2 } });
    expect(calls[0]?.url).toBe(`${BASE}/v1/assets?pageSize=2`);
    expect(() => client.endpoint("poly.nope.nope")).toThrow("Unknown operation");
    expect(() => client.buildUrl("/v1/{name}", {})).toThrow("Missing required path parameter");
  });

  test("rejects path traversal, control characters and unsupported protocols", async () => {
    const client = new PolyClient({ fetch: mockFetch(() => json({})).fetch });
    expect(() => client.getAsset("../secret")).toThrow("Unsafe path parameter");
    expect(() => client.getAsset("assets/%2e%2e")).toThrow("Unsafe path parameter");
    expect(() => client.getAsset("assets//id")).toThrow("Unsafe path parameter");
    expect(() => client.getAsset("assets/\u0001")).toThrow("Unsafe path parameter");
    expect(() => client.getAsset("")).toThrow("Empty path parameter");
    expect(() => new PolyClient({ baseUrl: "ftp://example.test" }).buildUrl("/v1/assets")).toThrow(
      "Unsupported protocol"
    );
    expect(new PolyClient({ baseUrl: "https://example.test/api" }).buildUrl("/v1/assets").toString()).toBe(
      "https://example.test/api/v1/assets"
    );
  });

  test("retries 429 honouring Retry-After, then succeeds", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: "rate" }, 429, { "Retry-After": "0" }) : json({ ok: true })
    );
    const client = new PolyClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listAssets()).resolves.toEqual({ ok: true });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "down" }, 503));
    const client = new PolyClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listAssets().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx and rejects malformed JSON", async () => {
    const notFound = mockFetch(() => json({ error: "missing" }, 404));
    const client = new PolyClient({ fetch: notFound.fetch, maxRetries: 3 });
    await expect(client.getAsset("assets/1")).rejects.toThrow("HTTP 404");
    expect(notFound.calls).toHaveLength(1);

    const malformed = mockFetch(() => new Response("{not-json", { status: 200 }));
    await expect(new PolyClient({ fetch: malformed.fetch }).listAssets()).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("rejects CRLF header injection and honours caller aborts", async () => {
    const { fetch } = mockFetch(() => json({}));
    await expect(
      new PolyClient({ fetch, headers: { "X-Bad": "a\r\nInjected: 1" } }).listAssets()
    ).rejects.toThrow("Invalid CRLF sequence in header value");
    await expect(
      new PolyClient({ fetch, accessToken: "abc\ndef" }).listAssets()
    ).rejects.toThrow("Invalid CRLF sequence in header value");

    const controller = new AbortController();
    const aborting: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    await expect(
      new PolyClient({ fetch: aborting, maxRetries: 0 }).listAssets({}, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("builds one strict tool per endpoint with handlers", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    expect(MCP_TOOLS.map((tool) => tool.name).sort()).toEqual([
      "assets_get",
      "assets_list",
      "users_assets_list",
      "users_liked_assets_list",
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.method).toBe("GET");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
    const getTool = MCP_TOOLS.find((tool) => tool.operationId === "poly.assets.get");
    expect(getTool?.inputSchema.safeParse({ path: { name: "assets/1" } }).success).toBe(true);
    expect(getTool?.inputSchema.safeParse({ path: { name: "../etc/passwd" } }).success).toBe(false);
    expect(getTool?.inputSchema.safeParse({}).success).toBe(false);
    const listTool = MCP_TOOLS.find((tool) => tool.operationId === "poly.assets.list");
    expect(listTool?.inputSchema.safeParse({ query: { pageSize: 500 } }).success).toBe(false);
    expect(listTool?.inputSchema.safeParse({ query: { maxComplexity: "HUGE" } }).success).toBe(false);
    expect(listTool?.inputSchema.safeParse({ query: { maxComplexity: "SIMPLE" } }).success).toBe(true);
    expect(toolNameFor("poly.users.assets.list")).toBe("users_assets_list");
  });

  test("handler executes the SDK call and returns JSON text", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "assets/9", displayName: "Dragon" }));
    const tools = createMcpTools(new PolyClient({ fetch }));
    const tool = tools.find((entry) => entry.operationId === "poly.assets.get");
    if (!tool) {
      throw new Error("assets get tool missing");
    }
    const result = await tool.handler({ path: { name: "assets/9" }, query: { prettyPrint: true } });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"name\":\"assets/9\",\"displayName\":\"Dragon\"}");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1/assets/9");
    expect(url.searchParams.get("prettyPrint")).toBe("true");
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "unauthorized" }, 401));
    const server = createMcpServer(new PolyClient({ fetch, maxRetries: 0 }));
    const invalid = await server.callTool("assets_get", { path: { name: "../secret" } });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const missing = await server.callTool("assets_get", {});
    expect(missing.isError).toBe(true);
    const failure = await server.callTool("assets_get", { path: { name: "assets/1" } });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result and listTools covers all endpoints", async () => {
    const server = createMcpServer(new PolyClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toBe("Unknown tool: does_not_exist");
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(server.name).toBe("apisguru-apis-googleapis.com-poly-v1-openapi");
    expect(server.version).toBe("v1");
  });
});
