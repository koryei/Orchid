import { describe, expect, test } from "bun:test";
import {
  ApiError,
  MySqlQueryPerformanceInsightsClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type TopQueryStatisticsInput,
  type WaitStatisticsInput,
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

const SUBSCRIPTION = "ffffffff-ffff-ffff-ffff-ffffffffffff";
const RESOURCE_GROUP = "testResourceGroupName";
const SERVER = "testServerName";
const SERVER_PATH = `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.DBforMySQL/servers/${SERVER}`;
const SERVER_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforMySQL/servers/{serverName}";
const SERVER_PARAMS = {
  subscriptionId: SUBSCRIPTION,
  resourceGroupName: RESOURCE_GROUP,
  serverName: SERVER,
};
const TOP_QUERY_INPUT: TopQueryStatisticsInput = {
  properties: {
    aggregationFunction: "avg",
    aggregationWindow: "PT15M",
    numberOfTopQueries: 5,
    observationEndTime: "2019-05-01T17:15:00Z",
    observationStartTime: "2019-05-01T17:00:00Z",
    observedMetric: "duration",
  },
};
const WAIT_INPUT: WaitStatisticsInput = {
  properties: {
    aggregationWindow: "PT15M",
    observationEndTime: "2019-05-06T17:45:00Z",
    observationStartTime: "2019-05-06T17:30:00Z",
  },
};

describe("endpoints", () => {
  test("manifest parity", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      `GET ${SERVER_TEMPLATE}/queryTexts`,
      `GET ${SERVER_TEMPLATE}/queryTexts/{queryId}`,
      `GET ${SERVER_TEMPLATE}/topQueryStatistics`,
      `GET ${SERVER_TEMPLATE}/topQueryStatistics/{queryStatisticId}`,
      `GET ${SERVER_TEMPLATE}/waitStatistics`,
      `GET ${SERVER_TEMPLATE}/waitStatistics/{waitStatisticsId}`,
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("client", () => {
  test("query texts list", async () => {
    const payload = {
      value: [{ id: "1", name: "1", properties: { queryId: "1", queryText: "SELECT 1" } }],
      nextLink: "next",
    };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new MySqlQueryPerformanceInsightsClient({ fetch, token: "secret-token" });
    const result = await client.queryTextsListByServer(SERVER_PARAMS, ["1", "2"]);
    expect(result).toEqual(payload);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(`${SERVER_PATH}/queryTexts`);
    expect(url.searchParams.getAll("queryIds")).toEqual(["1", "2"]);
    expect(url.searchParams.get("api-version")).toBe("2018-06-01");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer secret-token");
  });

  test("query texts get", async () => {
    const single = { id: "1", name: "1", properties: { queryId: "1", queryText: "SELECT 1" } };
    const { fetch, calls } = mockFetch(() => json(single));
    const client = createClient({ fetch });
    await expect(client.queryTextsGet(SERVER_PARAMS, "1")).resolves.toEqual(single);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`${SERVER_PATH}/queryTexts/1`);
    expect(url.searchParams.get("api-version")).toBe("2018-06-01");
  });

  test("top query list", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new MySqlQueryPerformanceInsightsClient({ fetch });
    await client.topQueryStatisticsListByServer(SERVER_PARAMS, TOP_QUERY_INPUT);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(TOP_QUERY_INPUT);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${SERVER_PATH}/topQueryStatistics`);
  });

  test("statistics get", async () => {
    const statistic = { name: "66-636923268000000000-636923277000000000-avg-duration" };
    const wait = { name: "636927606000000000-636927615000000000-send" };
    const { fetch, calls } = mockFetch((_url, _init, call) => json(call === 1 ? statistic : wait));
    const client = createClient({ fetch });
    await expect(client.topQueryStatisticsGet(SERVER_PARAMS, "stat-1")).resolves.toEqual(statistic);
    await expect(client.waitStatisticsGet(SERVER_PARAMS, "wait-1")).resolves.toEqual(wait);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${SERVER_PATH}/topQueryStatistics/stat-1`);
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(`${SERVER_PATH}/waitStatistics/wait-1`);
  });

  test("wait list", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch });
    await client.waitStatisticsListByServer(SERVER_PARAMS, WAIT_INPUT);
    expect(calls[0]?.method).toBe("GET");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(WAIT_INPUT);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${SERVER_PATH}/waitStatistics`);
  });

  test("retry", async () => {
    const list = { value: [{ name: "1" }] };
    const flaky = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(list)
    );
    const client = new MySqlQueryPerformanceInsightsClient({
      fetch: flaky.fetch,
      baseDelayMs: 1,
      maxRetries: 2,
    });
    await expect(client.queryTextsListByServer(SERVER_PARAMS, ["1"])).resolves.toEqual(list);
    expect(flaky.calls).toHaveLength(2);

    const down = mockFetch(() => json({ message: "down" }, 503));
    const failing = new MySqlQueryPerformanceInsightsClient({
      fetch: down.fetch,
      baseDelayMs: 1,
      maxRetries: 1,
    });
    const error = await failing.queryTextsGet(SERVER_PARAMS, "1").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(down.calls).toHaveLength(2);
  });

  test("hostile input", async () => {
    const traversal = new MySqlQueryPerformanceInsightsClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(traversal.queryTextsGet(SERVER_PARAMS, "../secrets")).rejects.toThrow(
      "Path traversal segment rejected"
    );

    const malformed = new MySqlQueryPerformanceInsightsClient({
      fetch: mockFetch(() => new Response("{not-json")).fetch,
      maxRetries: 0,
    });
    await expect(malformed.queryTextsListByServer(SERVER_PARAMS, ["1"])).rejects.toThrow(
      "Malformed JSON response"
    );

    expect(() =>
      new MySqlQueryPerformanceInsightsClient({ baseUrl: "ftp://example.test" }).buildUrl("/providers")
    ).toThrow("Unsupported protocol");
  });
});

describe("mcp", () => {
  test("tool parity", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list handler", async () => {
    const { fetch } = mockFetch(() => json({ value: [{ name: "1" }] }));
    const tools = createMcpTools(new MySqlQueryPerformanceInsightsClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "query_texts_list_by_server");
    if (!tool) {
      throw new Error("query_texts_list_by_server tool missing");
    }
    const result = await tool.handler({ ...SERVER_PARAMS, queryIds: ["1"] });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"value\":[{\"name\":\"1\"}]}");
  });

  test("validation and errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "forbidden" }, 403));
    const server = createMcpServer(new MySqlQueryPerformanceInsightsClient({ fetch }));
    const invalid = await server.callTool("top_query_statistics_get", {
      ...SERVER_PARAMS,
      queryStatisticId: "",
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("top_query_statistics_get", {
      ...SERVER_PARAMS,
      queryStatisticId: "stat-1",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("body forwarding and unknown tool", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const server = createMcpServer(new MySqlQueryPerformanceInsightsClient({ fetch }));
    const result = await server.callTool("wait_statistics_list_by_server", {
      ...SERVER_PARAMS,
      body: WAIT_INPUT,
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("GET");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(WAIT_INPUT);

    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(6);
  });
});
