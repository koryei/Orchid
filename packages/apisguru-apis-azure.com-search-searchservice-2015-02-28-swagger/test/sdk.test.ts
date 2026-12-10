import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type DataSource,
  type FetchLike,
  type Index,
  type Indexer,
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

function empty(status: number): Response {
  return new Response(null, { status });
}

const datasource: DataSource = {
  name: "orders-ds",
  type: "azuresql",
  credentials: { connectionString: "Server=db;Database=orders" },
  container: { name: "orders" },
};

const indexer: Indexer = {
  name: "orders-indexer",
  dataSourceName: "orders-ds",
  targetIndexName: "orders-index",
};

const index: Index = {
  name: "orders-index",
  fields: [
    { name: "id", type: "Edm.String", key: true },
    { name: "title", type: "Edm.String", searchable: true },
  ],
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toHaveLength(19);
    expect(new Set(keys).size).toBe(19);
    expect(keys).toContain("GET /datasources");
    expect(keys).toContain("POST /datasources");
    expect(keys).toContain("DELETE /datasources('{dataSourceName}')");
    expect(keys).toContain("PUT /datasources('{dataSourceName}')");
    expect(keys).toContain("POST /indexers('{indexerName}')/search.reset");
    expect(keys).toContain("POST /indexers('{indexerName}')/search.run");
    expect(keys).toContain("GET /indexers('{indexerName}')/search.status");
    expect(keys).toContain("GET /indexes('{indexName}')/search.stats");
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listDataSources sends api-version and decodes the list payload", async () => {
    const payload = { value: [datasource] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch, apiKey: "secret-key" });
    const result = await client.listDataSources({ clientRequestId: "req-1" });
    expect(result).toEqual(payload);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://azure.local");
    expect(url.pathname).toBe("/datasources");
    expect(url.searchParams.get("api-version")).toBe("2015-02-28");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("client-request-id")).toBe("req-1");
    expect(calls[0]?.headers.get("api-key")).toBe("secret-key");
  });

  test("createDataSource posts the definition as JSON", async () => {
    const { fetch, calls } = mockFetch(() => json(datasource, 201));
    const client = createClient({ fetch });
    const created = await client.createDataSource({ body: datasource });
    expect(created.name).toBe("orders-ds");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(datasource);
  });

  test("datasource item path is OData-quoted and URL-encoded", async () => {
    const { fetch, calls } = mockFetch(() => json(datasource));
    const client = new OrchidClient({ fetch });
    await client.getDataSource({ dataSourceName: "orders ds" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/datasources('orders%20ds')");
  });

  test("deleteDataSource resolves undefined on 204", async () => {
    const { fetch, calls } = mockFetch(() => empty(204));
    const client = new OrchidClient({ fetch });
    await expect(client.deleteDataSource({ dataSourceName: "orders-ds" })).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/datasources('orders-ds')");
  });

  test("indexer operations hit reset, run and status sub-paths", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/search.status")
        ? json({ status: "running", executionHistory: [] })
        : empty(url.pathname.endsWith("/search.run") ? 202 : 204)
    );
    const client = new OrchidClient({ fetch });
    await client.resetIndexer({ indexerName: "orders-indexer" });
    await client.runIndexer({ indexerName: "orders-indexer" });
    const status = await client.getIndexerStatus({ indexerName: "orders-indexer" });
    expect(status.status).toBe("running");
    expect(calls.map((call) => `${call.method} ${new URL(call.url).pathname}`)).toEqual([
      "POST /indexers('orders-indexer')/search.reset",
      "POST /indexers('orders-indexer')/search.run",
      "GET /indexers('orders-indexer')/search.status",
    ]);
  });

  test("createIndexer and createOrUpdateIndexer send bodies", async () => {
    const { fetch, calls } = mockFetch(() => json(indexer, 201));
    const client = new OrchidClient({ fetch });
    await client.createIndexer({ body: indexer });
    await client.createOrUpdateIndexer({ indexerName: "orders-indexer", body: indexer });
    expect(calls.map((call) => `${call.method} ${new URL(call.url).pathname}`)).toEqual([
      "POST /indexers",
      "PUT /indexers('orders-indexer')",
    ]);
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual(indexer);
  });

  test("listIndexes forwards $select and getIndexStatistics reads stats", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/search.stats")
        ? json({ documentCount: 12, storageSize: 4096 })
        : json({ value: [index] })
    );
    const client = new OrchidClient({ fetch });
    const list = await client.listIndexes({ select: "name,fields" });
    expect(list.value).toHaveLength(1);
    expect(new URL(calls[0]?.url ?? "").searchParams.get("$select")).toBe("name,fields");
    const stats = await client.getIndexStatistics({ indexName: "orders-index" });
    expect(stats.documentCount).toBe(12);
    expect(new URL(calls[1]?.url ?? "").pathname).toBe("/indexes('orders-index')/search.stats");
  });

  test("createIndex and createOrUpdateIndex use POST and PUT on the index collection", async () => {
    const { fetch, calls } = mockFetch(() => json(index, 201));
    const client = new OrchidClient({ fetch });
    await client.createIndex({ body: index });
    await client.createOrUpdateIndex({ indexName: "orders-index", body: index });
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/indexes");
    expect(calls[1]?.method).toBe("PUT");
    expect(new URL(calls[1]?.url ?? "").pathname).toBe("/indexes('orders-index')");
  });

  test("getIndex and deleteIndex address a single index", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json(index) : empty(204)
    );
    const client = new OrchidClient({ fetch });
    const fetched = await client.getIndex({ indexName: "orders-index" });
    expect(fetched.name).toBe("orders-index");
    await client.deleteIndex({ indexName: "orders-index" });
    expect(calls.map((call) => call.method)).toEqual(["GET", "DELETE"]);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(datasource)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getDataSource({ dataSourceName: "orders-ds" })).resolves.toEqual(datasource);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 503, message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listIndexers().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: 503, message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 404, message: "missing" }, 404));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getIndexer({ indexerName: "missing" })).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listDataSources()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listIndexes({ signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported base URL protocols and CRLF header injection", async () => {
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/indexes")).toThrow(
      "Unsupported protocol"
    );
    const { fetch } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch, headers: { "X-Evil": "a\r\nb" } });
    await expect(client.listDataSources()).rejects.toThrow("Invalid CRLF sequence in header value");
  });
});

describe("MCP server", () => {
  test("exposes one strict-schema tool per OpenAPI operation", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(19);
    expect(new Set(keys).size).toBe(19);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("datasources_list handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [datasource] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "datasources_list");
    if (!tool) {
      throw new Error("datasources_list tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({ value: [datasource] });
    expect(calls).toHaveLength(1);
  });

  test("indexes_list handler validates $select input", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("indexes_list", { select: 5 });
    expect(invalid.isError).toBe(true);
    const ok = await server.callTool("indexes_list", { select: "*" });
    expect(ok.isError).toBeUndefined();
    expect(new URL(calls[0]?.url ?? "").searchParams.get("$select")).toBe("*");
  });

  test("indexers_run handler posts to search.run and reports ok", async () => {
    const { fetch, calls } = mockFetch(() => empty(202));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("indexers_run", { indexerName: "orders-indexer" });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({ ok: true });
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/indexers('orders-indexer')/search.run");
  });

  test("indexes_get handler reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ code: 500, message: "boom" }, 500));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const failure = await server.callTool("indexes_get", { indexName: "orders-index" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("500:")).toBe(true);
  });

  test("unknown tools return an error result and listTools covers all tools", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(19);
  });
});
