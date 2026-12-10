import { describe, expect, test } from "bun:test";
import {
  ApiError,
  SDK_ENDPOINTS,
  SqlQueriesClient,
  createClient,
  type FetchLike,
  type QueryStatisticListResult,
  type QueryTextListResult,
  type TopQueriesListResult,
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

const SUBSCRIPTION = "00000000-1111-2222-3333-444444444444";
const RESOURCE_GROUP = "group1";
const SERVER = "sqlcrudtest";
const DATABASE = "db1";
const QUERY_ID = "19";

const SCOPE = {
  subscriptionId: SUBSCRIPTION,
  resourceGroupName: RESOURCE_GROUP,
  serverName: SERVER,
  databaseName: DATABASE,
};

const DATABASE_PATH = `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Sql/servers/${SERVER}/databases/${DATABASE}`;
const TOP_QUERIES_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/databases/{databaseName}/topQueries";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      `GET ${TOP_QUERIES_TEMPLATE}`,
      `GET ${TOP_QUERIES_TEMPLATE}/{queryId}/queryText`,
      `GET ${TOP_QUERIES_TEMPLATE}/{queryId}/statistics`,
    ]);
    expect(SDK_ENDPOINTS.map((entry) => entry.operationId)).toEqual([
      "Queries_ListByDatabase",
      "QueryTexts_ListByQuery",
      "QueryStatistics_ListByQuery",
    ]);
  });
});

describe("SqlQueriesClient", () => {
  test("listTopQueries targets the management host with api-version and decodes JSON", async () => {
    const payload: TopQueriesListResult = {
      value: [{ numberOfTopQueries: 1, observedMetric: "cpu", queries: [{ queryId: QUERY_ID }] }],
    };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new SqlQueriesClient({ fetch, token: "secret-token" });
    const result = await client.listTopQueries(SCOPE);
    expect(result).toEqual(payload);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(`${DATABASE_PATH}/topQueries`);
    expect(url.searchParams.get("api-version")).toBe("2014-04-01");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer secret-token");
  });

  test("listQueryText and listQueryStatistics keep multi-segment paths", async () => {
    const textPayload: QueryTextListResult = {
      value: [{ queryText: "SELECT 1", name: "19", type: "text" }],
    };
    const statsPayload: QueryStatisticListResult = {
      value: [
        {
          queryId: QUERY_ID,
          intervals: [
            {
              executionCount: 12,
              intervalStartTime: "2017-07-11T16:00:00",
              metrics: [{ name: "cpu", unit: "percentage", value: 0.5 }],
            },
          ],
        },
      ],
    };
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json(textPayload) : json(statsPayload)
    );
    const client = createClient({ fetch });
    const scope = { ...SCOPE, queryId: QUERY_ID };

    const text = await client.listQueryText(scope);
    expect(text).toEqual(textPayload);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${DATABASE_PATH}/topQueries/${QUERY_ID}/queryText`);

    const stats = await client.listQueryStatistics(scope);
    expect(stats).toEqual(statsPayload);
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(
      `${DATABASE_PATH}/topQueries/${QUERY_ID}/statistics`
    );
  });

  test("retries 429 honouring Retry-After, then surfaces ApiError when 503 persists", async () => {
    const payload: TopQueriesListResult = { value: [{ queries: [{ queryId: QUERY_ID }] }] };
    const flaky = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(payload)
    );
    const client = new SqlQueriesClient({ fetch: flaky.fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listTopQueries(SCOPE)).resolves.toEqual(payload);
    expect(flaky.calls).toHaveLength(2);

    const down = mockFetch(() => json({ message: "down" }, 503));
    const failing = new SqlQueriesClient({ fetch: down.fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await failing.listTopQueries(SCOPE).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(down.calls).toHaveLength(2);
  });

  test("rejects path traversal, malformed JSON and unsafe base URLs", async () => {
    const traversal = new SqlQueriesClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(traversal.listQueryText({ ...SCOPE, queryId: ".." })).rejects.toThrow(
      "Path traversal segment rejected"
    );

    const malformed = new SqlQueriesClient({
      fetch: mockFetch(() => new Response("{not-json")).fetch,
      maxRetries: 0,
    });
    await expect(malformed.listTopQueries(SCOPE)).rejects.toThrow("Malformed JSON response");

    expect(() => new SqlQueriesClient({ baseUrl: "ftp://example.test" }).buildUrl("/topQueries")).toThrow(
      "Unsupported protocol"
    );
  });

  test("rejects CRLF header injection", async () => {
    const client = new SqlQueriesClient({
      fetch: mockFetch(() => json({ value: [] })).fetch,
      headers: { "X-Trace": "bad\r\nInjected: 1" },
    });
    await expect(client.listTopQueries(SCOPE)).rejects.toThrow("Invalid CRLF sequence in header value");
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

  test("queries_list_by_database handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ value: [{ numberOfTopQueries: 2 }] }));
    const tools = createMcpTools(new SqlQueriesClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "queries_list_by_database");
    if (!tool) {
      throw new Error("queries_list_by_database tool missing");
    }
    const result = await tool.handler(SCOPE);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"value\":[{\"numberOfTopQueries\":2}]}");
  });

  test("query_statistics validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "forbidden" }, 403));
    const server = createMcpServer(new SqlQueriesClient({ fetch }));
    const invalid = await server.callTool("query_statistics_list_by_query", {
      ...SCOPE,
      queryId: "",
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("query_statistics_list_by_query", {
      ...SCOPE,
      queryId: QUERY_ID,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("query_texts_list_by_query forwards the scope and unknown tools fail", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [{ queryText: "SELECT 1" }] }));
    const server = createMcpServer(new SqlQueriesClient({ fetch }));
    const result = await server.callTool("query_texts_list_by_query", {
      ...SCOPE,
      queryId: QUERY_ID,
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("GET");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `${DATABASE_PATH}/topQueries/${QUERY_ID}/queryText`
    );

    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(3);
  });
});
