import { describe, expect, test } from "bun:test";
import {
  ApiError,
  SDK_ENDPOINTS,
  SearchServiceClient,
  createClient,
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

function empty(status: number): Response {
  return new Response(null, { status });
}

const EXPECTED_ENDPOINTS: readonly string[] = [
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
];

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect([...SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)].sort()).toEqual(
      [...EXPECTED_ENDPOINTS].sort()
    );
    expect(SDK_ENDPOINTS).toHaveLength(EXPECTED_ENDPOINTS.length);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("SearchServiceClient", () => {
  test("listDataSources targets the service host with api-version and api-key", async () => {
    const payload = { value: [{ name: "ds1" }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new SearchServiceClient({ fetch, apiKey: "admin-key" });
    const result = await client.listDataSources({ clientRequestId: "req-1" });
    expect(result).toEqual(payload);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://azure.local");
    expect(url.pathname).toBe("/datasources");
    expect(url.searchParams.get("api-version")).toBe("2015-02-28-Preview");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("api-key")).toBe("admin-key");
    expect(call?.headers.get("client-request-id")).toBe("req-1");
  });

  test("datasource CRUD fills the OData path, sends JSON bodies and honours ETag headers", async () => {
    const body = { name: "ds1", type: "azuresql", credentials: { connectionString: "cs" }, container: { name: "t" } };
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 3 ? empty(204) : json(body)
    );
    const client = createClient({ fetch });
    await client.createDataSource(body);
    await client.createOrUpdateDataSource("ds1", body, { ifMatch: "etag-1" });
    await client.deleteDataSource("ds1");

    const [create, update, remove] = calls;
    expect(create?.method).toBe("POST");
    expect(create?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(create?.body ?? "{}")).toEqual(body);
    expect(new URL(update?.url ?? "").pathname).toBe("/datasources('ds1')");
    expect(update?.method).toBe("PUT");
    expect(update?.headers.get("If-Match")).toBe("etag-1");
    expect(remove?.method).toBe("DELETE");
    expect(new URL(remove?.url ?? "").pathname).toBe("/datasources('ds1')");
  });

  test("indexer actions hit search.reset, search.run and search.status with POST/GET verbs", async () => {
    const info = { status: "running", executionHistory: [] };
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 3 ? json(info) : empty(call === 2 ? 202 : 204)
    );
    const client = new SearchServiceClient({ fetch });
    await client.resetIndexer("ix1");
    await client.runIndexer("ix1");
    const status = await client.getIndexerStatus("ix1");
    expect(status).toEqual(info);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/indexers('ix1')/search.reset");
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[1]?.url ?? "").pathname).toBe("/indexers('ix1')/search.run");
    expect(new URL(calls[2]?.url ?? "").pathname).toBe("/indexers('ix1')/search.status");
    expect(calls[2]?.method).toBe("GET");
  });

  test("index operations forward $select, allowIndexDowntime and analyze payloads", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch });
    await client.listIndexes({ select: "name,fields" });
    await client.createOrUpdateIndex("idx", { name: "idx", fields: [] }, { allowIndexDowntime: true });
    await client.analyzeIndex("idx", { text: "hello world", analyzer: "standard.lucene" });
    await client.getIndexStatistics("idx");

    const listed = new URL(calls[0]?.url ?? "");
    expect(listed.pathname).toBe("/indexes");
    expect(listed.searchParams.get("$select")).toBe("name,fields");

    const updated = new URL(calls[1]?.url ?? "");
    expect(updated.pathname).toBe("/indexes('idx')");
    expect(updated.searchParams.get("allowIndexDowntime")).toBe("true");

    const analyzed = calls[2];
    expect(new URL(analyzed?.url ?? "").pathname).toBe("/indexes('idx')/search.analyze");
    expect(JSON.parse(analyzed?.body ?? "{}")).toEqual({ text: "hello world", analyzer: "standard.lucene" });

    expect(new URL(calls[3]?.url ?? "").pathname).toBe("/indexes('idx')/search.stats");
  });

  test("retries 429 honouring Retry-After then surfaces ApiError when 503 persists", async () => {
    const payload = { value: [{ name: "ix" }] };
    const flaky = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(payload)
    );
    const client = new SearchServiceClient({ fetch: flaky.fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listIndexers()).resolves.toEqual(payload);
    expect(flaky.calls).toHaveLength(2);

    const down = mockFetch(() => json({ message: "down" }, 503));
    const failing = new SearchServiceClient({ fetch: down.fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await failing.listIndexers().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(down.calls).toHaveLength(2);
  });

  test("rejects path traversal, malformed JSON, CRLF headers and unsupported base URLs", async () => {
    const traversal = new SearchServiceClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(traversal.getIndex("..")).rejects.toThrow("Path traversal segment rejected");

    const malformed = new SearchServiceClient({
      fetch: mockFetch(() => new Response("{not-json")).fetch,
      maxRetries: 0,
    });
    await expect(malformed.listIndexes()).rejects.toThrow("Malformed JSON response");

    const crlf = new SearchServiceClient({ fetch: mockFetch(() => json({})).fetch, apiKey: "key\r\nInjected: 1" });
    await expect(crlf.listIndexes()).rejects.toThrow("Invalid CRLF sequence");

    expect(() => new SearchServiceClient({ baseUrl: "ftp://example.test" }).buildUrl("/indexes")).toThrow(
      "Unsupported protocol"
    );
  });
});

describe("MCP server", () => {
  test("exposes one strict Zod tool per OpenAPI operation", () => {
    expect([...MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)].sort()).toEqual(
      [...EXPECTED_ENDPOINTS].sort()
    );
    expect(MCP_TOOLS).toHaveLength(EXPECTED_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("indexes_list handler executes the SDK call and reports JSON text", async () => {
    const { fetch } = mockFetch(() => json({ value: [{ name: "idx" }] }));
    const tools = createMcpTools(new SearchServiceClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "indexes_list");
    if (!tool) {
      throw new Error("indexes_list tool missing");
    }
    const result = await tool.handler({ select: "name" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"value":[{"name":"idx"}]}');
  });

  test("indexers_run and indexers_reset resolve without a body", async () => {
    const { fetch, calls } = mockFetch(() => empty(204));
    const server = createMcpServer(new SearchServiceClient({ fetch }));
    const run = await server.callTool("indexers_run", { indexerName: "ix1" });
    expect(run.isError).toBeUndefined();
    expect(run.content[0]?.text).toBe("null");
    const reset = await server.callTool("indexers_reset", { indexerName: "ix1" });
    expect(reset.isError).toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["POST", "POST"]);
  });

  test("indexes_analyze validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "forbidden" }, 403));
    const server = createMcpServer(new SearchServiceClient({ fetch }));
    const invalid = await server.callTool("indexes_analyze", { indexName: "", body: { text: "x" } });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("indexes_analyze", { indexName: "idx", body: { text: "x" } });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("datasources_create forwards the parsed body and unknown tools fail", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "ds1" }));
    const server = createMcpServer(new SearchServiceClient({ fetch }));
    const result = await server.callTool("datasources_create", { body: { name: "ds1", type: "azuresql" } });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("POST");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ name: "ds1", type: "azuresql" });

    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(20);
  });
});
