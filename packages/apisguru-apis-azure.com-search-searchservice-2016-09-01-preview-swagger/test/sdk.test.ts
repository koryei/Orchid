import { describe, expect, test } from "bun:test";
import { ApiError, SDK_ENDPOINTS, SearchServiceClient, createClient, type FetchLike } from "../src/client";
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

const BASE = "https://svc.search.windows.net";

describe("SDK endpoint manifest", () => {
  test("covers all 26 OpenAPI operations", () => {
    expect(SDK_ENDPOINTS).toHaveLength(26);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.operationId.length).toBeGreaterThan(0);
      expect(["GET", "PUT", "POST", "DELETE"]).toContain(endpoint.method);
    }
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toContain("POST /indexes('{indexName}')/search.analyze");
    expect(keys).toContain("GET /servicestats");
    expect(new Set(keys).size).toBe(SDK_ENDPOINTS.length);
  });
});

describe("SearchServiceClient", () => {
  test("listDataSources sends api-version, api-key and decodes the payload", async () => {
    const payload = {
      value: [
        {
          name: "ds1",
          type: "azureblob",
          credentials: { connectionString: "redacted" },
          container: { name: "c1" },
        },
      ],
    };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new SearchServiceClient({ fetch, baseUrl: BASE, apiKey: "secret-key" });
    await expect(client.listDataSources()).resolves.toEqual(payload);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe(BASE);
    expect(url.pathname).toBe("/datasources");
    expect(url.searchParams.get("api-version")).toBe("2016-09-01-Preview");
    expect(calls[0]?.headers.get("api-key")).toBe("secret-key");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("name-scoped datasource helpers build OData-style paths", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({
        name: "myds",
        type: "azureblob",
        credentials: { connectionString: "redacted" },
        container: { name: "c1" },
      })
    );
    const client = new SearchServiceClient({ fetch, baseUrl: BASE });
    const body = {
      name: "myds",
      type: "azureblob",
      credentials: { connectionString: "redacted" },
      container: { name: "c1" },
    };
    await client.getDataSource("myds");
    await client.createOrUpdateDataSource("myds", body);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/datasources('myds')");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[1]?.method).toBe("PUT");
    expect(calls[1]?.headers.get("Prefer")).toBe("return=representation");
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual(body);
  });

  test("indexer lifecycle calls hit search.reset, search.run and search.status", async () => {
    const { fetch, calls } = mockFetch((url) => {
      if (url.pathname.endsWith("/search.status")) {
        return json({ status: "running", executionHistory: [] });
      }
      return new Response(null, { status: url.pathname.endsWith("/search.run") ? 202 : 204 });
    });
    const client = new SearchServiceClient({ fetch, baseUrl: BASE });
    await expect(client.resetIndexer("ix1")).resolves.toBeUndefined();
    await expect(client.runIndexer("ix1")).resolves.toBeUndefined();
    const status = await client.getIndexerStatus("ix1");
    expect(status.status).toBe("running");
    expect(calls.map((call) => `${call.method} ${new URL(call.url).pathname}`)).toEqual([
      "POST /indexers('ix1')/search.reset",
      "POST /indexers('ix1')/search.run",
      "GET /indexers('ix1')/search.status",
    ]);
  });

  test("listIndexes forwards $select and createOrUpdateIndex forwards allowIndexDowntime", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "hotels", fields: [] }));
    const client = createClient({ fetch, baseUrl: BASE });
    await client.listIndexes({ select: "name" });
    await client.createOrUpdateIndex("hotels", { name: "hotels", fields: [] }, { allowIndexDowntime: true });
    const listUrl = new URL(calls[0]?.url ?? "");
    expect(listUrl.pathname).toBe("/indexes");
    expect(listUrl.searchParams.get("$select")).toBe("name");
    const putUrl = new URL(calls[1]?.url ?? "");
    expect(putUrl.pathname).toBe("/indexes('hotels')");
    expect(putUrl.searchParams.get("allowIndexDowntime")).toBe("true");
    expect(calls[1]?.method).toBe("PUT");
  });

  test("analyzeIndex posts the analyze request and returns tokens", async () => {
    const payload = { tokens: [{ token: "text", startOffset: 0, endOffset: 4, position: 0 }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new SearchServiceClient({ fetch, baseUrl: BASE });
    const result = await client.analyzeIndex("hotels", { text: "text to analyze", analyzer: "standard.lucene" });
    expect(result.tokens?.[0]?.token).toBe("text");
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/indexes('hotels')/search.analyze");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ text: "text to analyze", analyzer: "standard.lucene" });
  });

  test("getServiceStatistics and getIndexStatistics decode numeric payloads", async () => {
    const { fetch } = mockFetch((url) =>
      url.pathname === "/servicestats"
        ? json({ counters: { indexesCount: { usage: 3, quota: 3 } }, limits: { maxFieldsPerIndex: 1000 } })
        : json({ documentCount: 239572, storageSize: 72375920 })
    );
    const client = new SearchServiceClient({ fetch, baseUrl: BASE });
    const service = await client.getServiceStatistics();
    expect(service.counters?.indexesCount?.quota).toBe(3);
    expect(service.limits?.maxFieldsPerIndex).toBe(1000);
    const stats = await client.getIndexStatistics("hotels");
    expect(stats.documentCount).toBe(239572);
    expect(stats.storageSize).toBe(72375920);
  });

  test("synonym map CRUD covers list, create, get, update and delete", async () => {
    const map = { name: "s1", format: "solr", synonyms: "usa, united states" };
    const { fetch, calls } = mockFetch((url, init) => {
      if (init?.method === "DELETE") {
        return new Response(null, { status: 204 });
      }
      if (url.pathname === "/synonymmaps") {
        return json(init?.method === "POST" ? map : { value: [map] });
      }
      return json(map);
    });
    const client = new SearchServiceClient({ fetch, baseUrl: BASE });
    expect((await client.listSynonymMaps()).value).toHaveLength(1);
    expect((await client.createSynonymMap(map)).name).toBe("s1");
    expect((await client.getSynonymMap("s1")).format).toBe("solr");
    expect((await client.createOrUpdateSynonymMap("s1", map)).name).toBe("s1");
    await expect(client.deleteSynonymMap("s1")).resolves.toBeUndefined();
    expect(calls.map((call) => `${call.method} ${new URL(call.url).pathname}`)).toEqual([
      "GET /synonymmaps",
      "POST /synonymmaps",
      "GET /synonymmaps('s1')",
      "PUT /synonymmaps('s1')",
      "DELETE /synonymmaps('s1')",
    ]);
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "throttled" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new SearchServiceClient({ fetch, baseUrl: BASE, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listIndexers()).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "Unavailable" } }, 503));
    const client = new SearchServiceClient({ fetch, baseUrl: BASE, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listIndexes().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: "Unavailable" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx and rejects malformed JSON", async () => {
    const unauthorized = mockFetch(() => json({ error: { code: "Unauthorized" } }, 401));
    const client = new SearchServiceClient({ fetch: unauthorized.fetch, baseUrl: BASE, maxRetries: 3 });
    await expect(client.listSynonymMaps()).rejects.toThrow("HTTP 401");
    expect(unauthorized.calls).toHaveLength(1);

    const malformed = mockFetch(() => new Response("{not-json", { status: 200 }));
    const broken = new SearchServiceClient({ fetch: malformed.fetch, baseUrl: BASE, maxRetries: 0 });
    await expect(broken.getServiceStatistics()).rejects.toThrow("Malformed JSON response");
  });

  test("rejects unsafe base urls and path traversal names", () => {
    expect(() => new SearchServiceClient({ baseUrl: "ftp://example.test" }).buildUrl("/datasources")).toThrow(
      "Unsupported protocol"
    );
    const client = new SearchServiceClient({ fetch: mockFetch(() => json({})).fetch, baseUrl: BASE });
    expect(client.buildUrl("/datasources", { "api-version": "2016-09-01-Preview" }).toString()).toBe(
      `${BASE}/datasources?api-version=2016-09-01-Preview`
    );
    expect(() => client.getDataSource("../etc/passwd")).toThrow("Unsafe path parameter");
    expect(() => client.deleteIndex("bad\r\nname")).toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("exposes one strict tool per OpenAPI operation", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(keys).toContain(`${endpoint.method} ${endpoint.path}`);
    }
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("datasources_get handler executes the SDK call", async () => {
    const payload = {
      name: "myds",
      type: "azureblob",
      credentials: { connectionString: "redacted" },
      container: { name: "c1" },
    };
    const { fetch, calls } = mockFetch(() => json(payload));
    const tools = createMcpTools(new SearchServiceClient({ fetch, baseUrl: BASE }));
    const tool = tools.find((entry) => entry.name === "datasources_get");
    if (!tool) {
      throw new Error("datasources_get tool missing");
    }
    const result = await tool.handler({ dataSourceName: "myds" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(payload));
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/datasources('myds')");
  });

  test("indexes_analyze handler validates input and reports HTTP failures", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { message: "BadRequest" } }, 400));
    const server = createMcpServer(new SearchServiceClient({ fetch, baseUrl: BASE }));
    const invalid = await server.callTool("indexes_analyze", { indexName: "hotels" });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const failure = await server.callTool("indexes_analyze", { indexName: "hotels", body: { text: "hello" } });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("400:")).toBe(true);
  });

  test("indexers_run handler resolves to an ok result for 202", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 202 }));
    const server = createMcpServer(new SearchServiceClient({ fetch, baseUrl: BASE }));
    const result = await server.callTool("indexers_run", { indexerName: "ix1" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("ok");
    expect(calls[0]?.method).toBe("POST");
  });

  test("unknown tools return an error result and listTools is complete", async () => {
    const server = createMcpServer(new SearchServiceClient({ fetch: mockFetch(() => json({})).fetch, baseUrl: BASE }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
