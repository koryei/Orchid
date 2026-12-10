import { describe, expect, test } from "bun:test";
import {
  ApiError,
  SDK_ENDPOINTS,
  SearchServiceClient,
  createClient,
  type DataSourceListResult,
  type FetchLike,
  type Index,
  type SynonymMap,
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

const EMPTY = new Response(null, { status: 204 });

const indexBody: Index = {
  name: "hotels",
  fields: [{ name: "hotelId", type: "Edm.String", key: true }],
};

const synonymMapBody: SynonymMap = {
  name: "mysynonymmap",
  format: "solr",
  synonyms: "USA, United States",
};

const dataSourceList: DataSourceListResult = {
  value: [
    {
      name: "mydocdbdatasource",
      type: "cosmosdb",
      credentials: { connectionString: "AccountEndpoint=https://cosmos.example.test" },
      container: { name: "myDocDbCollectionId" },
    },
  ],
};

describe("SDK endpoint manifest", () => {
  test("covers all 31 OpenAPI operations exactly once", () => {
    expect(SDK_ENDPOINTS).toHaveLength(31);
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(new Set(keys).size).toBe(31);
    expect(keys).toContain("GET /datasources");
    expect(keys).toContain("POST /indexers('{indexerName}')/search.reset");
    expect(keys).toContain("PUT /synonymmaps('{synonymMapName}')");
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("SearchServiceClient", () => {
  test("listDataSources targets the service host with api-version and auth headers", async () => {
    const { fetch, calls } = mockFetch(() => json(dataSourceList));
    const client = new SearchServiceClient({ fetch, serviceName: "mysearch", apiKey: "secret-key" });
    const result = await client.listDataSources();
    expect(result).toEqual(dataSourceList);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://mysearch.search.windows.net");
    expect(url.pathname).toBe("/datasources");
    expect(url.searchParams.get("api-version")).toBe("2017-11-11-Preview");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("api-key")).toBe("secret-key");
  });

  test("listIndexes forwards $select and getIndex targets a quoted path segment", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ value: [indexBody] }) : json(indexBody)
    );
    const client = createClient({ fetch, baseUrl: "https://svc.example.test/" });
    await client.listIndexes({ select: "name,fields" });
    const listUrl = new URL(calls[0]?.url ?? "");
    expect(listUrl.searchParams.get("$select")).toBe("name,fields");

    const found = await client.getIndex("hotels");
    expect(found).toEqual(indexBody);
    expect(new URL(calls[1]?.url ?? "").pathname).toBe("/indexes('hotels')");
  });

  test("createIndex sends a JSON body and 201 response is decoded", async () => {
    const { fetch, calls } = mockFetch(() => json(indexBody, 201));
    const client = new SearchServiceClient({ fetch });
    const created = await client.createIndex(indexBody);
    expect(created).toEqual(indexBody);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(indexBody);
  });

  test("createOrUpdateSynonymMap sets Prefer and conditional headers", async () => {
    const { fetch, calls } = mockFetch(() => json(synonymMapBody));
    const client = new SearchServiceClient({ fetch });
    const updated = await client.createOrUpdateSynonymMap("mysynonymmap", synonymMapBody, {
      ifMatch: "\"etag-1\"",
      clientRequestId: "req-1",
    });
    expect(updated).toEqual(synonymMapBody);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("prefer")).toBe("return=representation");
    expect(calls[0]?.headers.get("if-match")).toBe("\"etag-1\"");
    expect(calls[0]?.headers.get("client-request-id")).toBe("req-1");
  });

  test("indexer lifecycle: reset, run and status", async () => {
    const statusPayload = { status: "running", lastResult: { status: "success", itemsProcessed: 11 } };
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 3 ? json(statusPayload) : EMPTY
    );
    const client = new SearchServiceClient({ fetch });
    await expect(client.resetIndexer("myindexer")).resolves.toBeUndefined();
    await expect(client.runIndexer("myindexer")).resolves.toBeUndefined();
    const info = await client.getIndexerStatus("myindexer");
    expect(info.status).toBe("running");
    expect(calls.map((call) => call.method)).toEqual(["POST", "POST", "GET"]);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/indexers('myindexer')/search.reset");
    expect(new URL(calls[1]?.url ?? "").pathname).toBe("/indexers('myindexer')/search.run");
    expect(new URL(calls[2]?.url ?? "").pathname).toBe("/indexers('myindexer')/search.status");
  });

  test("analyzeIndex posts the analyze request and returns tokens", async () => {
    const tokens = { tokens: [{ token: "text", startOffset: 0, endOffset: 4, position: 0 }] };
    const { fetch, calls } = mockFetch(() => json(tokens));
    const client = new SearchServiceClient({ fetch });
    const result = await client.analyzeIndex("hotels", { text: "text to analyze", analyzer: "en.lucene" });
    expect(result).toEqual(tokens);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/indexes('hotels')/search.analyze");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ text: "text to analyze", analyzer: "en.lucene" });
  });

  test("retries 429 honouring Retry-After, then surfaces ApiError when 503 persists", async () => {
    const flaky = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ documentCount: 5 })
    );
    const client = new SearchServiceClient({ fetch: flaky.fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getIndexStatistics("hotels")).resolves.toEqual({ documentCount: 5 });
    expect(flaky.calls).toHaveLength(2);

    const down = mockFetch(() => json({ message: "down" }, 503));
    const failing = new SearchServiceClient({ fetch: down.fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await failing.getServiceStatistics().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(down.calls).toHaveLength(2);
  });

  test("rejects path traversal, malformed JSON and unsupported protocols", async () => {
    const traversal = new SearchServiceClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(traversal.getIndex("../secrets")).rejects.toThrow("Path traversal segment rejected");

    const malformed = new SearchServiceClient({
      fetch: mockFetch(() => new Response("{not-json")).fetch,
      maxRetries: 0,
    });
    await expect(malformed.listSkillsets()).rejects.toThrow("Malformed JSON response");

    expect(() => new SearchServiceClient({ baseUrl: "ftp://example.test" }).buildUrl("/indexes")).toThrow(
      "Unsupported protocol"
    );
  });
});

describe("MCP server", () => {
  test("exposes one strict Zod tool per OpenAPI operation", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("skillsets_list handler executes the SDK call", async () => {
    const payload = { value: [{ name: "demoskillset", description: "demo", skills: [] }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const tools = createMcpTools(new SearchServiceClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "skillsets_list");
    if (!tool) {
      throw new Error("skillsets_list tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(payload));
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/skillsets");
  });

  test("indexes_get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "forbidden" }, 403));
    const server = createMcpServer(new SearchServiceClient({ fetch }));
    const invalid = await server.callTool("indexes_get", { indexName: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("indexes_get", { indexName: "hotels" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("datasources_create tool forwards the parsed body and unknown tools fail", async () => {
    const dataSource = {
      name: "myblobdatasource",
      type: "azureblob",
      credentials: { connectionString: "ResourceId=/subscriptions/x" },
      container: { name: "mycontainer" },
    };
    const { fetch, calls } = mockFetch(() => json(dataSource, 201));
    const server = createMcpServer(new SearchServiceClient({ fetch }));
    const result = await server.callTool("datasources_create", { body: dataSource });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("POST");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(dataSource);

    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(31);
  });

  test("synonymmaps_delete tool resolves to a null payload on 204", async () => {
    const { fetch, calls } = mockFetch(() => EMPTY);
    const tools = createMcpTools(new SearchServiceClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "synonymmaps_delete");
    if (!tool) {
      throw new Error("synonymmaps_delete tool missing");
    }
    const result = await tool.handler({ synonymMapName: "mysynonymmap" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
    expect(calls[0]?.method).toBe("DELETE");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/synonymmaps('mysynonymmap')");
  });
});
