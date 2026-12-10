import { describe, expect, test } from "bun:test";
import {
  API_VERSION,
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  joinList,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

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
    const headers = new Headers(init?.headers);
    const body = typeof init?.body === "string" ? init.body : undefined;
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
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "GET /docs",
      "GET /docs('{key}')",
      "GET /docs/$count",
      "GET /docs/search.autocomplete",
      "POST /docs/search.index",
      "POST /docs/search.post.autocomplete",
      "POST /docs/search.post.search",
      "POST /docs/search.post.suggest",
      "GET /docs/search.suggest",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("search sends query parameters and the api-version", async () => {
    const payload = { value: [{ docId: "1", title: "Nice Hotel" }], "@odata.count": 1 };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.search({
      searchText: "nice hotels",
      count: true,
      facets: ["category,count:10", "rating"],
      highlightFields: ["title", "description"],
      orderBy: ["search.score() desc"],
      top: 10,
    });
    expect(result).toEqual(payload);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/docs");
    expect(calls[0]?.method).toBe("GET");
    expect(url.searchParams.get("api-version")).toBe(API_VERSION);
    expect(url.searchParams.get("search")).toBe("nice hotels");
    expect(url.searchParams.get("$count")).toBe("true");
    expect(url.searchParams.getAll("facet")).toEqual(["category,count:10", "rating"]);
    expect(url.searchParams.get("highlight")).toBe("title,description");
    expect(url.searchParams.get("$orderby")).toBe("search.score() desc");
    expect(url.searchParams.get("$top")).toBe("10");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getDocument encodes the key and selects fields", async () => {
    const { fetch, calls } = mockFetch(() => json({ docId: "a b", title: "Nice Hotel" }));
    const client = createClient({ fetch, baseUrl: "https://svc.search.windows.net/indexes('idx')" });
    const doc = await client.getDocument("a b", { selectedFields: ["docId", "title"] });
    expect(doc).toEqual({ docId: "a b", title: "Nice Hotel" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/indexes('idx')/docs('a%20b')");
    expect(url.searchParams.get("$select")).toBe("docId,title");
    expect(url.searchParams.get("api-version")).toBe(API_VERSION);
  });

  test("count returns the numeric document count", async () => {
    const { fetch, calls } = mockFetch(() => json(427));
    const client = new OrchidClient({ fetch });
    await expect(client.count()).resolves.toBe(427);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/docs/$count");
  });

  test("index posts the batch as JSON with a client request id", async () => {
    const response = { value: [{ key: "1", status: true, statusCode: 200 }] };
    const { fetch, calls } = mockFetch(() => json(response));
    const client = new OrchidClient({ fetch });
    const batch = { value: [{ "@search.action": "upload" as const, key: "1", title: "Nice Hotel" }] };
    const result = await client.index(batch, {
      clientRequestId: "3f2504e0-4f89-11d3-9a0c-0305e82c3301",
    });
    expect(result).toEqual(response);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.headers.get("client-request-id")).toBe("3f2504e0-4f89-11d3-9a0c-0305e82c3301");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(batch);
  });

  test("rejects a malformed client request id", async () => {
    const { fetch, calls } = mockFetch(() => json([]));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.count({ clientRequestId: "not-a-uuid" })).rejects.toThrow("must be a UUID");
    expect(calls).toHaveLength(0);
  });

  test("autocomplete and suggest forward their required parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch });
    await client.autocomplete({ searchText: "washington medic", suggesterName: "sg", top: 3 });
    await client.suggest({ searchText: "hote", suggesterName: "sg", select: ["docId", "title"] });
    const auto = new URL(calls[0]?.url ?? "");
    expect(auto.pathname).toBe("/docs/search.autocomplete");
    expect(auto.searchParams.get("search")).toBe("washington medic");
    expect(auto.searchParams.get("suggesterName")).toBe("sg");
    expect(auto.searchParams.get("$top")).toBe("3");
    const suggest = new URL(calls[1]?.url ?? "");
    expect(suggest.pathname).toBe("/docs/search.suggest");
    expect(suggest.searchParams.get("$select")).toBe("docId,title");
  });

  test("post endpoints send their request bodies", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch });
    await client.searchPost({ search: "nice hotels", top: 5 });
    await client.autocompletePost({ search: "wash", suggesterName: "sg" });
    await client.suggestPost({ search: "hote", suggesterName: "sg" });
    expect(calls.map((call) => new URL(call.url).pathname)).toEqual([
      "/docs/search.post.search",
      "/docs/search.post.autocomplete",
      "/docs/search.post.suggest",
    ]);
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ search: "nice hotels", top: 5 });
    expect(JSON.parse(calls[2]?.body ?? "{}")).toEqual({ search: "hote", suggesterName: "sg" });
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(7)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.count()).resolves.toBe(7);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.count().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "bad request" }, 400));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.search()).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.count()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.count({ signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and CRLF header injection", async () => {
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/docs")).toThrow(
      "Unsupported protocol"
    );
    const { fetch } = mockFetch(() => json(1));
    const client = new OrchidClient({ fetch, headers: { "x-test": "a\r\nb" }, maxRetries: 0 });
    await expect(client.count()).rejects.toThrow("Invalid CRLF sequence");
  });

  test("joinList collapses arrays and drops empty ones", () => {
    expect(joinList(["a", "b"])).toBe("a,b");
    expect(joinList([])).toBeUndefined();
    expect(joinList(undefined)).toBeUndefined();
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("documents_count handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(427));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "documents_count");
    if (!tool) {
      throw new Error("documents_count tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("427");
  });

  test("documents_search_get handler validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad request" }, 400));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("documents_search_get", { minimumCoverage: 500 });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("documents_search_get", { searchText: "hotel" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("400:")).toBe(true);
  });

  test("documents_get handler returns the document JSON", async () => {
    const { fetch, calls } = mockFetch(() => json({ docId: "1", title: "Nice Hotel" }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("documents_get", { key: "1", selectedFields: ["title"] });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify({ docId: "1", title: "Nice Hotel" }));
    expect(new URL(calls[0]?.url ?? "").searchParams.get("$select")).toBe("title");
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
