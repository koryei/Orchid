import { describe, expect, test } from "bun:test";
import {
  ApiError,
  MariaDbQueryPerformanceInsightsClient,
  SDK_ENDPOINTS,
  buildPath,
  createClient,
  sanitizePathParam,
} from "../src/client.js";
import {
  MCP_TOOLS,
  QueryTextsListByServerInput,
  TopQueryStatisticsListByServerInput,
  WaitStatisticsGetInput,
  createTools,
  findTool,
} from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
  body: string | undefined;
}

const QUERY_TEXT = {
  id: "/subscriptions/sub-1/resourceGroups/rg/providers/Microsoft.DBforMariaDB/servers/server-1/queryTexts/1",
  name: "1",
  type: "Microsoft.DBforMariaDB/servers/queryTexts",
  properties: {
    queryId: "1",
    queryText: "UPDATE `performance_schema`.`setup_instruments` SET `ENABLED` = ? , `TIMED` = ? WHERE NAME = ?",
  },
};

const QUERY_STATISTIC = {
  id: "/subscriptions/sub-1/resourceGroups/rg/providers/Microsoft.DBforMariaDB/servers/server-1/queryStatistic/66-avg-duration",
  name: "66-avg-duration",
  type: "Microsoft.DBforMariaDB/servers/queryStatistics",
  properties: {
    aggregationFunction: "avg",
    databaseNames: ["/subscriptions/sub-1/resourceGroups/rg/providers/Microsoft.DBforMariaDB/servers/server-1/databases/mariadb"],
    endTime: "2019-05-01T17:15:00Z",
    metricDisplayName: "Query duration",
    metricName: "duration",
    metricValue: 123.301446136,
    metricValueUnit: "milliseconds",
    queryExecutionCount: 1,
    queryId: "66",
    startTime: "2019-05-01T17:00:00Z",
  },
};

const WAIT_STATISTIC = {
  id: "/subscriptions/sub-1/resourceGroups/rg/providers/Microsoft.DBforMariaDB/servers/server-1/waitStatistics/636927606000000000-send",
  name: "636927606000000000-send",
  type: "Microsoft.DBforMariaDB/servers/waitStatistics",
  properties: {
    count: 2,
    databaseName: "/subscriptions/sub-1/resourceGroups/rg/providers/Microsoft.DBforMariaDB/servers/server-1/databases/mariadb",
    endTime: "2019-05-06T17:45:00Z",
    eventName: "wait/io/socket/sql/client_connection",
    eventTypeName: "send",
    queryId: 2,
    startTime: "2019-05-06T17:30:00Z",
    totalTimeInMs: 12.345,
    userId: 0,
  },
};

function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function rawResponse(body: string, status = 200): Response {
  return new Response(body, { status, headers: { "Content-Type": "application/json" } });
}

function makeFetch(responses: Response[]): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const queue = [...responses];
  const impl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    calls.push({
      url: String(input),
      method: init?.method ?? "GET",
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    return queue.shift() ?? jsonResponse({ error: "unexpected call" }, 500);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

const SERVER = { subscriptionId: "sub-1", resourceGroupName: "rg", serverName: "server-1" };

const TOP_QUERY_BODY = {
  properties: {
    aggregationFunction: "avg",
    aggregationWindow: "PT15M",
    numberOfTopQueries: 5,
    observationEndTime: "2019-05-01T17:15:00Z",
    observationStartTime: "2019-05-01T17:00:00Z",
    observedMetric: "duration",
  },
};

const WAIT_BODY = {
  properties: {
    aggregationWindow: "PT15M",
    observationEndTime: "2019-05-06T17:45:00Z",
    observationStartTime: "2019-05-06T17:30:00Z",
  },
};

describe("endpoint manifest", () => {
  test("SDK_ENDPOINTS covers all 6 Query Performance Insights operations", () => {
    expect(SDK_ENDPOINTS.length).toBe(6);
    const keys = new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    const prefix =
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforMariaDB/servers/{serverName}";
    expect(keys.has(`GET ${prefix}/queryTexts`)).toBe(true);
    expect(keys.has(`GET ${prefix}/queryTexts/{queryId}`)).toBe(true);
    expect(keys.has(`GET ${prefix}/topQueryStatistics`)).toBe(true);
    expect(keys.has(`GET ${prefix}/topQueryStatistics/{queryStatisticId}`)).toBe(true);
    expect(keys.has(`GET ${prefix}/waitStatistics`)).toBe(true);
    expect(keys.has(`GET ${prefix}/waitStatistics/{waitStatisticsId}`)).toBe(true);
  });

  test("MCP_TOOLS matches SDK_ENDPOINTS one to one", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    const sdkKeys = new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    for (const tool of MCP_TOOLS) {
      expect(sdkKeys.has(`${tool.method} ${tool.path}`)).toBe(true);
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.description.length).toBeGreaterThan(0);
    }
    expect(findTool("mariadb_queryperformanceinsights_query_texts_get")?.path).toContain("/queryTexts/{queryId}");
    expect(findTool("missing_tool")).toBeUndefined();
  });
});

describe("path handling", () => {
  test("buildPath substitutes every template parameter", () => {
    expect(
      buildPath("/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}", {
        subscriptionId: "sub-1",
        resourceGroupName: "rg",
      })
    ).toBe("/subscriptions/sub-1/resourceGroups/rg");
  });

  test("buildPath throws on a missing parameter", () => {
    expect(() => buildPath("/subscriptions/{subscriptionId}", {})).toThrow("Missing required path parameter");
  });

  test("sanitizePathParam blocks traversal and keeps slashes between segments", () => {
    expect(sanitizePathParam("/subscriptions/abc/resourceGroups/rg")).toBe(
      "/subscriptions/abc/resourceGroups/rg"
    );
    expect(() => sanitizePathParam("../../etc/passwd")).toThrow("Unsafe path parameter");
    expect(() => sanitizePathParam("a%2eb")).toThrow("Unsafe path parameter");
    expect(() => sanitizePathParam("a\r\nb")).toThrow("Unsafe path parameter");
    expect(() => sanitizePathParam("")).toThrow("Unsafe path parameter");
  });
});

describe("MariaDbQueryPerformanceInsightsClient", () => {
  test("listQueryTexts repeats queryIds and sets api-version", async () => {
    const mock = makeFetch([jsonResponse({ value: [QUERY_TEXT] })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.listQueryTexts({ ...SERVER, queryIds: ["1", "2"] });

    expect(result?.value?.[0]?.properties?.queryId).toBe("1");
    const call = mock.calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(
      "/subscriptions/sub-1/resourceGroups/rg/providers/Microsoft.DBforMariaDB/servers/server-1/queryTexts"
    );
    expect(url.searchParams.get("api-version")).toBe("2018-06-01");
    expect(url.searchParams.getAll("queryIds")).toEqual(["1", "2"]);
  });

  test("getQueryText encodes the queryId path segment", async () => {
    const mock = makeFetch([jsonResponse(QUERY_TEXT)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.getQueryText({ ...SERVER, queryId: "1" });

    expect(result?.properties?.queryText).toContain("performance_schema");
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub-1/resourceGroups/rg/providers/Microsoft.DBforMariaDB/servers/server-1/queryTexts/1"
    );
  });

  test("listTopQueryStatistics sends the JSON body", async () => {
    const mock = makeFetch([jsonResponse({ value: [QUERY_STATISTIC] })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.listTopQueryStatistics({ ...SERVER, body: TOP_QUERY_BODY });

    expect(result?.value?.[0]?.properties?.metricName).toBe("duration");
    const call = mock.calls[0];
    expect(call?.method).toBe("GET");
    expect(call?.body).toBe(JSON.stringify(TOP_QUERY_BODY));
    expect(new URL(call?.url ?? "").pathname).toBe(
      "/subscriptions/sub-1/resourceGroups/rg/providers/Microsoft.DBforMariaDB/servers/server-1/topQueryStatistics"
    );
  });

  test("getTopQueryStatistic returns the query statistic", async () => {
    const mock = makeFetch([jsonResponse(QUERY_STATISTIC)]);
    const client = new MariaDbQueryPerformanceInsightsClient({ fetch: mock.fetch, baseUrl: "https://example.test" });
    const result = await client.getTopQueryStatistic({ ...SERVER, queryStatisticId: "66-avg-duration" });

    expect(result?.properties?.queryExecutionCount).toBe(1);
    expect(mock.calls[0]?.url).toStartWith(
      "https://example.test/subscriptions/sub-1/resourceGroups/rg/providers/Microsoft.DBforMariaDB/servers/server-1/topQueryStatistics/66-avg-duration"
    );
  });

  test("listWaitStatistics sends the JSON body", async () => {
    const mock = makeFetch([jsonResponse({ value: [WAIT_STATISTIC] })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.listWaitStatistics({ ...SERVER, body: WAIT_BODY });

    expect(result?.value?.[0]?.properties?.totalTimeInMs).toBe(12.345);
    expect(mock.calls[0]?.body).toBe(JSON.stringify(WAIT_BODY));
  });

  test("getWaitStatistic returns the wait statistic", async () => {
    const mock = makeFetch([jsonResponse(WAIT_STATISTIC)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.getWaitStatistic({ ...SERVER, waitStatisticsId: "636927606000000000-send" });

    expect(result?.properties?.eventTypeName).toBe("send");
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub-1/resourceGroups/rg/providers/Microsoft.DBforMariaDB/servers/server-1/waitStatistics/636927606000000000-send"
    );
  });

  test("retries a 429 response with Retry-After and then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "rate limited" }, 429, { "Retry-After": "0" }),
      jsonResponse({ value: [QUERY_TEXT] }),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.listQueryTexts({ ...SERVER, queryIds: ["1"] });

    expect(result?.value?.length).toBe(1);
    expect(mock.calls.length).toBe(2);
  });

  test("retries 503 twice before giving up and throws ApiError", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ error: "unavailable" }, 503),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });

    await expect(client.listQueryTexts({ ...SERVER, queryIds: ["1"] })).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError on a 404 without retrying", async () => {
    const mock = makeFetch([jsonResponse({ error: "not found" }, 404)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.getQueryText({ ...SERVER, queryId: "1" })).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(1);
  });

  test("throws ApiError when a 200 response is malformed JSON", async () => {
    const mock = makeFetch([rawResponse("{not json")]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.getWaitStatistic({ ...SERVER, waitStatisticsId: "w-1" })).rejects.toBeInstanceOf(ApiError);
  });

  test("rejects an empty subscription id before issuing a request", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch });

    await expect(
      client.getQueryText({ subscriptionId: "", resourceGroupName: "rg", serverName: "s", queryId: "1" })
    ).rejects.toThrow("subscriptionId is required");
    expect(mock.calls.length).toBe(0);
  });

  test("rejects an empty queryIds list before issuing a request", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch });

    await expect(client.listQueryTexts({ ...SERVER, queryIds: [] })).rejects.toThrow("queryIds is required");
    expect(mock.calls.length).toBe(0);
  });

  test("rejects a CRLF header injection", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch, headers: { "x-test": "a\r\nb" } });

    await expect(client.getQueryText({ ...SERVER, queryId: "1" })).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
  });

  test("rejects a non-http base URL protocol", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch, baseUrl: "file:///etc/passwd" });

    await expect(client.getQueryText({ ...SERVER, queryId: "1" })).rejects.toThrow("Unsupported protocol");
  });
});

describe("MCP tool handlers", () => {
  test("query_texts_list_by_server handler validates input and calls the SDK", async () => {
    const mock = makeFetch([jsonResponse({ value: [QUERY_TEXT] })]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "mariadb_queryperformanceinsights_query_texts_list_by_server");
    expect(entry).toBeDefined();
    if (!entry) return;

    const parsed = entry.inputSchema.safeParse({ ...SERVER, queryIds: ["1", "2"] });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await entry.handler(parsed.data);
    expect(result).toBeDefined();
    expect(mock.calls.length).toBe(1);
    expect(new URL(mock.calls[0]?.url ?? "").searchParams.getAll("queryIds")).toEqual(["1", "2"]);
  });

  test("top_query_statistics_list_by_server handler sends the body", async () => {
    const mock = makeFetch([jsonResponse({ value: [QUERY_STATISTIC] })]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find(
      (tool) => tool.name === "mariadb_queryperformanceinsights_top_query_statistics_list_by_server"
    );
    expect(entry).toBeDefined();
    if (!entry) return;

    const parsed = entry.inputSchema.safeParse({ ...SERVER, body: TOP_QUERY_BODY });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    await entry.handler(parsed.data);
    expect(mock.calls[0]?.body).toContain("PT15M");
  });

  test("wait_statistics_get handler returns the wait statistic", async () => {
    const mock = makeFetch([jsonResponse(WAIT_STATISTIC)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "mariadb_queryperformanceinsights_wait_statistics_get");
    expect(entry).toBeDefined();
    if (!entry) return;

    const result = await entry.handler({ ...SERVER, waitStatisticsId: "636927606000000000-send" });
    expect(result).toEqual(WAIT_STATISTIC);
  });

  test("top_query_statistics_get handler rejects invalid input", async () => {
    const mock = makeFetch([jsonResponse(QUERY_STATISTIC)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "mariadb_queryperformanceinsights_top_query_statistics_get");
    expect(entry).toBeDefined();
    if (!entry) return;

    expect(entry.inputSchema.safeParse({ ...SERVER }).success).toBe(false);
    await expect(entry.handler({ ...SERVER })).rejects.toThrow();
    expect(mock.calls.length).toBe(0);
  });

  test("query_texts_get handler resolves the query text", async () => {
    const mock = makeFetch([jsonResponse(QUERY_TEXT)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "mariadb_queryperformanceinsights_query_texts_get");
    expect(entry).toBeDefined();
    if (!entry) return;

    const result = await entry.handler({ ...SERVER, queryId: "1" });
    expect(result).toEqual(QUERY_TEXT);
  });

  test("wait_statistics_list_by_server handler sends the body", async () => {
    const mock = makeFetch([jsonResponse({ value: [WAIT_STATISTIC] })]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find(
      (tool) => tool.name === "mariadb_queryperformanceinsights_wait_statistics_list_by_server"
    );
    expect(entry).toBeDefined();
    if (!entry) return;

    const result = await entry.handler({ ...SERVER, body: WAIT_BODY });
    expect(result).toEqual({ value: [WAIT_STATISTIC] });
    expect(mock.calls[0]?.method).toBe("GET");
  });
});

describe("Zod schemas", () => {
  test("QueryTextsListByServerInput rejects unknown properties", () => {
    expect(QueryTextsListByServerInput.safeParse({ ...SERVER, queryIds: ["1"], unexpected: true }).success).toBe(
      false
    );
  });

  test("QueryTextsListByServerInput rejects an empty queryIds array", () => {
    expect(QueryTextsListByServerInput.safeParse({ ...SERVER, queryIds: [] }).success).toBe(false);
  });

  test("QueryTextsListByServerInput rejects an invalid resource group name", () => {
    expect(
      QueryTextsListByServerInput.safeParse({ ...SERVER, resourceGroupName: "bad/name", queryIds: ["1"] }).success
    ).toBe(false);
  });

  test("TopQueryStatisticsListByServerInput requires the full body", () => {
    expect(TopQueryStatisticsListByServerInput.safeParse({ ...SERVER }).success).toBe(false);
    expect(
      TopQueryStatisticsListByServerInput.safeParse({
        ...SERVER,
        body: { properties: { aggregationFunction: "avg", aggregationWindow: "PT15M" } },
      }).success
    ).toBe(false);
    expect(TopQueryStatisticsListByServerInput.safeParse({ ...SERVER, body: TOP_QUERY_BODY }).success).toBe(true);
  });

  test("WaitStatisticsGetInput requires a waitStatisticsId", () => {
    expect(WaitStatisticsGetInput.safeParse({ ...SERVER }).success).toBe(false);
    expect(WaitStatisticsGetInput.safeParse({ ...SERVER, waitStatisticsId: "w-1" }).success).toBe(true);
  });
});
