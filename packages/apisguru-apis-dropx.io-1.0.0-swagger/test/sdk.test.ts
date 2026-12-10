import { describe, expect, test } from "bun:test";
import {
  ApiError,
  AUTH_HEADER,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers });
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

const EXPECTED_KEYS = [
  "GET /products/",
  "GET /products/link-search",
  "GET /products/link-search-v2",
  "GET /products/search",
  "GET /products/search-v2",
  "GET /products/title-search",
  "GET /users/usage",
];

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual(EXPECTED_KEYS);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("getProductDetails sends joined pids and the access token header", async () => {
    const payload = { products: [{ pid: "105287331", title: "Shoes" }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch, accessToken: "secret-token" });
    const result = await client.getProductDetails({ pids: ["105287331", "105287332"] });
    expect(result).toEqual(payload);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("http://dropx.io");
    expect(url.pathname).toBe("/api/v1/products/");
    expect(url.searchParams.get("pids")).toBe("105287331,105287332");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get(AUTH_HEADER)).toBe("secret-token");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("linkSearchProducts forwards url and providers", async () => {
    const { fetch, calls } = mockFetch(() => json({ results: [] }));
    const client = createClient({ fetch });
    await client.linkSearchProducts({
      url: "http%3A%2F%2Fwww.flipkart.com%2Fitem",
      providers: "www.flipkart.com,http://www.amazon.in",
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/api/v1/products/link-search");
    expect(url.searchParams.get("url")).toBe("http%3A%2F%2Fwww.flipkart.com%2Fitem");
    expect(url.searchParams.get("providers")).toBe("www.flipkart.com,http://www.amazon.in");
  });

  test("linkSearchProductsV2 and searchProductsV2 hit their own paths", async () => {
    const { fetch, calls } = mockFetch(() => json([]));
    const client = new OrchidClient({ fetch, baseUrl: "https://example.test/api/" });
    await client.linkSearchProductsV2({ url: "http%3A%2F%2Fx.test" });
    await client.searchProductsV2({ term: "iphone", providers: "www.flipkart.com" });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/api/products/link-search-v2");
    const second = new URL(calls[1]?.url ?? "");
    expect(second.pathname).toBe("/api/products/search-v2");
    expect(second.searchParams.get("term")).toBe("iphone");
    expect(second.searchParams.get("providers")).toBe("www.flipkart.com");
  });

  test("searchProducts and titleSearchProducts forward the term", async () => {
    const { fetch, calls } = mockFetch(() => json({ data: [] }));
    const client = new OrchidClient({ fetch });
    await client.searchProducts({ term: "red shoes" });
    await client.titleSearchProducts({ term: "red shoes" });
    expect(new URL(calls[0]?.url ?? "").searchParams.get("term")).toBe("red shoes");
    expect(new URL(calls[1]?.url ?? "").pathname).toBe("/api/v1/products/title-search");
    expect(new URL(calls[1]?.url ?? "").searchParams.get("providers")).toBeNull();
  });

  test("getUsage requests /users/usage with no query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ used: 12, limit: 100 }));
    const client = new OrchidClient({ fetch });
    const usage = await client.getUsage();
    expect(usage).toEqual({ used: 12, limit: 100 });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/api/v1/users/usage");
    expect(url.search).toBe("");
  });

  test("required parameters are validated before any request", async () => {
    const { fetch, calls } = mockFetch(() => json({ ok: true }));
    const client = new OrchidClient({ fetch });
    await expect(client.searchProducts({ term: " " })).rejects.toThrow("Missing required parameter: term");
    await expect(client.linkSearchProducts({ url: "" })).rejects.toThrow("Missing required parameter: url");
    expect(calls).toHaveLength(0);
    await expect(client.getProductDetails({ pids: "105287331" })).resolves.toEqual({ ok: true });
    expect(calls).toHaveLength(1);
    expect(new URL(calls[0]?.url ?? "").searchParams.get("pids")).toBe("105287331");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ ok: true })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getUsage()).resolves.toEqual({ ok: true });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getUsage().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 401 invalid authentication", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "Invalid authentication" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getUsage()).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("does not retry the 456 plan limit response", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "limit" }, 456));
    const client = new OrchidClient({ fetch, maxRetries: 2 });
    await expect(client.getUsage()).rejects.toThrow("HTTP 456");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getUsage()).rejects.toThrow("Malformed JSON response");
  });

  test("returns raw text body for non-2xx non-JSON responses", async () => {
    const { fetch } = mockFetch(() => new Response("boom", { status: 500 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    const error = await client.getUsage().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.body).toBe("boom");
    }
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getUsage({ signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and CRLF header injection", async () => {
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/users/usage")).toThrow(
      "Unsupported protocol"
    );
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Bad": "a\r\nInjected: 1" } });
    await expect(client.getUsage()).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(EXPECTED_KEYS);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("get_usage handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ used: 3 }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_usage");
    if (!tool) {
      throw new Error("get_usage tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"used\":3}");
  });

  test("search_products handler validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ message: "Invalid authentication" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("search_products", { term: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("search_products", { term: "iphone" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("link_search_products handler passes providers through", async () => {
    const { fetch, calls } = mockFetch(() => json({ matches: 1 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("link_search_products", {
      url: "http%3A%2F%2Fwww.amazon.in%2Fdp%2F1",
      providers: "http://www.amazon.in",
    });
    expect(result.isError).toBeUndefined();
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/api/v1/products/link-search");
    expect(url.searchParams.get("providers")).toBe("http://www.amazon.in");
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(EXPECTED_KEYS.length);
  });
});
