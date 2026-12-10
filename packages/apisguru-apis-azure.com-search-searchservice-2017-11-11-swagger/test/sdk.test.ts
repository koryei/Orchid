import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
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
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers,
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

const SPEC_ENDPOINTS = [
  "GET /datasources",
  "POST /datasources",
  "DELETE /datasources('{dataSourceName}')",
  "GET /datasources('{dataSourceName}')",
  "PUT /datasources('{dataSourceName}')",
  "GET /indexers",
  "POST /indexers",
  "DELETE /indexers('{indexerName}')",
  "GET /indexers('{indexerName}')",
  "PUT /indexers('{indexerName}')",
  "POST /indexers('{indexerName}')/search.reset",
  "POST /indexers('{indexerName}')/search.run",
  "GET /indexers('{indexerName}')/search.status",
  "GET /indexes",
  "POST /indexes",
  "DELETE /indexes('{indexName}')",
  "GET /indexes('{indexName}')",
  "PUT /indexes('{indexName}')",
  "POST /indexes('{indexName}')/search.analyze",
  "GET /indexes('{indexName}')/search.stats",
  "GET /servicestats",
  "GET /synonymmaps",
  "POST /synonymmaps",
  "DELETE /synonymmaps('{synonymMapName}')",
  "GET /synonymmaps('{synonymMapName}')",
  "PUT /synonymmaps('{synonymMapName}')",
];

describe("endpoint manifests", () => {
  test("SDK_ENDPOINTS covers 100% of the OpenAPI operations", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual(SPEC_ENDPOINTS);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });

  test("MCP_TOOLS covers 100% of the OpenAPI operations with strict schemas and handlers", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(SPEC_ENDPOINTS);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpectedProperty: 1 }).success).toBe(false);
    }
  });
});

describe("OrchidClient", () => {
  test("listIndexes sends api-version, $select and the api-key header", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [{ name: "hotels" }] }));
    const client = new OrchidClient({ fetch, apiKey: "secret", baseUrl: "https://svc.search.windows.net" });
    const result = await client.listIndexes({ select: "name" });
    expect(result.value?.[0]?.name).toBe("hotels");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/indexes");
    expect(url.searchParams.get("api-version")).toBe("2017-11-11");
    expect(url.searchParams.get("$select")).toBe("name");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("api-key")).toBe("secret");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getDataSource encodes the OData key without double quoting", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "my datasource" }));
    const client = createClient({ fetch, baseUrl: "https://svc.search.windows.net" });
    const result = await client.getDataSource("my datasource");
    expect(result.name).toBe("my datasource");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/datasources('my%20datasource')");
    expect(url.searchParams.get("api-version")).toBe("2017-11-11");
  });

  test("createOrUpdateIndex sends a JSON body, Prefer header and allowIndexDowntime", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "hotels" }));
    const client = new OrchidClient({ fetch, baseUrl: "https://svc.search.windows.net" });
    await client.createOrUpdateIndex(
      "hotels",
      { name: "hotels", fields: [{ name: "id", type: "Edm.String", key: true }] },
      { allowIndexDowntime: true, ifMatch: "etag-1" }
    );
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/indexes('hotels')");
    expect(url.searchParams.get("allowIndexDowntime")).toBe("true");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Prefer")).toBe("return=representation");
    expect(calls[0]?.headers.get("If-Match")).toBe("etag-1");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      name: "hotels",
      fields: [{ name: "id", type: "Edm.String", key: true }],
    });
  });

  test("analyzeIndex posts the analyzer request to search.analyze", async () => {
    const tokens = [{ token: "text", position: 0, startOffset: 0, endOffset: 4 }];
    const { fetch, calls } = mockFetch(() => json({ tokens }));
    const client = new OrchidClient({ fetch, baseUrl: "https://svc.search.windows.net" });
    const result = await client.analyzeIndex("hotels", { text: "text to analyze", analyzer: "standard" });
    expect(result.tokens).toEqual(tokens);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/indexes('hotels')/search.analyze");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ text: "text to analyze", analyzer: "standard" });
  });

  test("resetIndexer and runIndexer accept empty 204/202 responses", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      new Response(null, { status: call === 1 ? 204 : 202 })
    );
    const client = new OrchidClient({ fetch, baseUrl: "https://svc.search.windows.net" });
    await expect(client.resetIndexer("myindexer")).resolves.toBeUndefined();
    await expect(client.runIndexer("myindexer")).resolves.toBeUndefined();
    expect(calls.map((call) => new URL(call.url).pathname)).toEqual([
      "/indexers('myindexer')/search.reset",
      "/indexers('myindexer')/search.run",
    ]);
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "throttled" }, 429, { "Retry-After": "0" }) : json({ status: "running" })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getIndexerStatus("myindexer")).resolves.toEqual({ status: "running" });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "unavailable" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getServiceStatistics().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "unavailable" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "forbidden" }, 403));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.listDataSources()).rejects.toThrow("HTTP 403");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listSynonymMaps()).rejects.toThrow("Malformed JSON response");
  });

  test("rejects missing path parameters and invalid protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/indexes")).toThrow("Unsupported protocol");
    const http = new OrchidClient({ baseUrl: "https://example.test" });
    expect(() => http.buildUrl("/indexes('{indexName}')")).toThrow("Missing path parameter: indexName");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listIndexers({ signal: controller.signal })).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("indexes_get handler executes the SDK call and returns JSON text", async () => {
    const { fetch } = mockFetch(() => json({ name: "hotels", fields: [] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "indexes_get");
    if (!tool) {
      throw new Error("indexes_get tool missing");
    }
    const result = await tool.handler({ indexName: "hotels" });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({ name: "hotels", fields: [] });
  });

  test("indexes_analyze validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "not found" }, 404));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("indexes_analyze", { indexName: "hotels", body: {} });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("indexes_analyze", {
      indexName: "hotels",
      body: { text: "hello" },
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("indexers_run handler reports the accepted action", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 202 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("indexers_run", { indexerName: "myindexer" });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({ started: "myindexer" });
    expect(calls[0]?.method).toBe("POST");
  });

  test("unknown tools return an error result and listTools matches MCP_TOOLS", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SPEC_ENDPOINTS.length);
  });
});
