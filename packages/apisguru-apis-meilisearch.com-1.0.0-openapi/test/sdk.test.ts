import { describe, expect, test } from "bun:test";
import {
  API_PATHS,
  ApiError,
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
  body: string | null;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    const body = typeof init?.body === "string" ? init.body : null;
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers, body });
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
  test("covers every OpenAPI operation with unique method/path pairs", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toHaveLength(66);
    expect(new Set(keys).size).toBe(66);
    expect(keys).toContain("GET /health");
    expect(keys).toContain("POST /indexes/books/search");
    expect(keys).toContain("PATCH /indexes/books/settings/typo-tolerance");
    expect(keys).toContain("DELETE /tasks");
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("health performs a GET against the default base URL", async () => {
    const { fetch, calls } = mockFetch(() => json({ status: "available" }));
    const client = new OrchidClient({ fetch });
    await expect(client.health()).resolves.toEqual({ status: "available" });
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("http://localhost:7700/health");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("sends the bearer token and skips empty query values", async () => {
    const { fetch, calls } = mockFetch(() => json({ results: [], total: 0 }));
    const client = createClient({ fetch, apiKey: "master-key" });
    await client.getIndexes({ offset: 0, limit: undefined });
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer master-key");
    expect(url.pathname).toBe("/indexes");
    expect(url.searchParams.get("offset")).toBe("0");
    expect(url.searchParams.has("limit")).toBe(false);
  });

  test("searchInIndex forwards every provided search parameter", async () => {
    const { fetch, calls } = mockFetch(() => json({ hits: [] }));
    const client = new OrchidClient({ fetch });
    await client.searchInIndex({ q: "prinec", limit: 1, filter: 'genre="fantasy"', sort: "price" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/indexes/books/search");
    expect(url.searchParams.get("q")).toBe("prinec");
    expect(url.searchParams.get("limit")).toBe("1");
    expect(url.searchParams.get("filter")).toBe('genre="fantasy"');
    expect(url.searchParams.get("sort")).toBe("price");
  });

  test("addOrReplaceDocuments serialises the body and query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ taskUid: 1 }));
    const client = new OrchidClient({ fetch });
    const documents = [{ id: 1, title: "Pride and Prejudice" }];
    const result = await client.addOrReplaceDocuments({
      body: documents,
      primaryKey: "id",
      csvDelimiter: ";",
    });
    expect(result).toEqual({ taskUid: 1 });
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.body).toBe(JSON.stringify(documents));
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/indexes/books/documents");
    expect(url.searchParams.get("primaryKey")).toBe("id");
    expect(url.searchParams.get("csvDelimiter")).toBe(";");
  });

  test("deleteTasks sends task filters on a DELETE request", async () => {
    const { fetch, calls } = mockFetch(() => json({ taskUid: 9 }));
    const client = new OrchidClient({ fetch });
    await client.deleteTasks({ indexUids: "books", statuses: "failed", limit: 2 });
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("DELETE");
    expect(url.pathname).toBe("/tasks");
    expect(url.searchParams.get("indexUids")).toBe("books");
    expect(url.searchParams.get("statuses")).toBe("failed");
    expect(url.searchParams.get("limit")).toBe("2");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ status: "available" })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.health()).resolves.toEqual({ status: "available" });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError once retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.version().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "bad key" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.globalStats()).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.health()).rejects.toThrow("Malformed JSON response");
  });

  test("accepts an empty response body", async () => {
    const { fetch } = mockFetch(() => new Response("", { status: 200 }));
    const client = new OrchidClient({ fetch });
    await expect(client.createADump()).resolves.toBeUndefined();
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.health({ signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and keeps paths same-origin", () => {
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/health")).toThrow(
      "Unsupported protocol"
    );
    const url = new OrchidClient({ baseUrl: "https://meili.example" }).buildUrl(API_PATHS.version);
    expect(url.origin).toBe("https://meili.example");
    expect(url.pathname).toBe("/version");
  });

  test("rejects CRLF injection in header values", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Test": "value\r\nInjected: 1" } });
    await expect(client.health()).rejects.toThrow("Invalid CRLF sequence in header value");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(SDK_ENDPOINTS.length);
    expect(new Set(keys)).toEqual(new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)));
    expect(new Set(MCP_TOOLS.map((tool) => tool.name)).size).toBe(MCP_TOOLS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("health tool executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ status: "available" }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "health");
    if (!tool) {
      throw new Error("health tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"status":"available"}');
    expect(calls[0]?.url).toBe("http://localhost:7700/health");
  });

  test("search tool forwards query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ hits: [{ id: 2 }] }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("search_in_index", { q: "pride", limit: 1 });
    expect(result.isError).toBeUndefined();
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/indexes/books/search");
    expect(url.searchParams.get("q")).toBe("pride");
    expect(url.searchParams.get("limit")).toBe("1");
  });

  test("reports validation and HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad key" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("search_in_index", { q: 42 });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("get_all_settings", {});
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(MCP_TOOLS.length);
    expect(API_PATHS.health).toBe("/health");
  });
});
