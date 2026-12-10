import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";
import type {
  RecommendedElasticPool,
  RecommendedElasticPoolListMetricsResult,
  RecommendedElasticPoolListResult,
} from "../src/client";

const SUB_ID = "00000000-1111-2222-3333-444444444444";
const RESOURCE_GROUP = "sqlcrudtest-6852";
const SERVER_NAME = "sqlcrudtest-2080";
const POOL_NAME = "ElasticPool1";

const POOL_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/recommendedElasticPools";
const POOL_ITEM_TEMPLATE = `${POOL_TEMPLATE}/{recommendedElasticPoolName}`;

const SERVER_PATH = `/subscriptions/${SUB_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Sql/servers/${SERVER_NAME}`;
const POOL_PATH = `${SERVER_PATH}/recommendedElasticPools`;
const POOL_ITEM_PATH = `${POOL_PATH}/${POOL_NAME}`;

const POOL: RecommendedElasticPool = {
  id: POOL_ITEM_PATH,
  name: POOL_NAME,
  type: "Microsoft.Sql/servers/recommendedElasticPools",
  properties: {
    databaseDtuMax: 200.5,
    databaseDtuMin: 100.6,
    databaseEdition: "Standard",
    databases: [],
    dtu: 1000,
    maxObservedDtu: 900.2,
    maxObservedStorageMB: 350,
    metrics: [{ dateTime: "2015-04-01T00:00:00Z", dtu: 100.5, sizeGB: 15.4 }],
    observationPeriodEnd: "2014-11-15T00:00:00Z",
    observationPeriodStart: "2014-11-01T00:00:00Z",
    storageMB: 1000.3,
  },
};

const POOL_LIST: RecommendedElasticPoolListResult = { value: [POOL] };

const METRICS: RecommendedElasticPoolListMetricsResult = {
  value: [
    { dateTime: "2017-07-24T12:00:00Z", dtu: 0.01758824557626567, sizeGB: 0.921875 },
    { dateTime: "2017-07-25T12:00:00Z", dtu: 0.018937532104510685, sizeGB: 0.921875 },
  ],
};

interface Recorded {
  url: URL;
  method: string;
  headers: Headers;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({ url, method: init?.method ?? "GET", headers: new Headers(init?.headers) });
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

const SERVER_PARAMS = { resourceGroupName: RESOURCE_GROUP, serverName: SERVER_NAME } as const;
const POOL_PARAMS = { ...SERVER_PARAMS, recommendedElasticPoolName: POOL_NAME } as const;

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      `GET ${POOL_TEMPLATE}`,
      `GET ${POOL_ITEM_TEMPLATE}`,
      `GET ${POOL_ITEM_TEMPLATE}/metrics`,
    ]);
    expect(new Set(SDK_ENDPOINTS.map((entry) => entry.operationId))).toEqual(
      new Set([
        "RecommendedElasticPools_ListByServer",
        "RecommendedElasticPools_Get",
        "RecommendedElasticPools_ListMetrics",
      ])
    );
  });
});

describe("OrchidClient", () => {
  test("listByServer calls the pools collection with api-version and bearer auth", async () => {
    const { fetch, calls } = mockFetch(() => json(POOL_LIST));
    const client = new OrchidClient({ fetch, accessToken: "token-123", subscriptionId: SUB_ID });
    const result = await client.listByServer(SERVER_PARAMS);
    expect(result).toEqual(POOL_LIST);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url.origin).toBe("https://management.azure.com");
    expect(calls[0]?.url.pathname).toBe(POOL_PATH);
    expect(calls[0]?.url.searchParams.get("api-version")).toBe("2014-04-01");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
  });

  test("get interpolates the recommended elastic pool name into the path", async () => {
    const { fetch, calls } = mockFetch(() => json(POOL));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const result = await client.get(POOL_PARAMS);
    expect(result.properties?.databaseEdition).toBe("Standard");
    expect(calls[0]?.url.pathname).toBe(POOL_ITEM_PATH);
    expect(calls[0]?.method).toBe("GET");
  });

  test("listMetrics reads the metrics sub-resource", async () => {
    const { fetch, calls } = mockFetch(() => json(METRICS));
    const client = createClient({ fetch, subscriptionId: SUB_ID });
    const result = await client.listMetrics(POOL_PARAMS);
    expect(result.value).toHaveLength(2);
    expect(calls[0]?.url.pathname).toBe(`${POOL_ITEM_PATH}/metrics`);
    expect(calls[0]?.url.searchParams.get("api-version")).toBe("2014-04-01");
  });

  test("honours an api-version override per call", async () => {
    const { fetch, calls } = mockFetch(() => json(POOL_LIST));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    await client.listByServer(SERVER_PARAMS, { apiVersion: "2015-05-01" });
    expect(calls[0]?.url.searchParams.get("api-version")).toBe("2015-05-01");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ code: "429" }, 429, { "Retry-After": "0" }) : json(POOL)
    );
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.get(POOL_PARAMS)).resolves.toEqual(POOL);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "ServiceUnavailable" }, 503));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listByServer(SERVER_PARAMS).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "ServiceUnavailable" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 404 client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "NotFound" }, 404));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, maxRetries: 3 });
    await expect(client.get(POOL_PARAMS)).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, maxRetries: 0 });
    await expect(client.listByServer(SERVER_PARAMS)).rejects.toThrow("Malformed JSON response");
  });

  test("blocks path traversal, missing parameters and non-http base URLs", () => {
    const client = new OrchidClient({ subscriptionId: SUB_ID });
    expect(() => client.buildUrl(POOL_TEMPLATE, { ...SERVER_PARAMS, subscriptionId: "../other" })).toThrow(
      "Unsafe path parameter"
    );
    expect(() => client.buildUrl(POOL_TEMPLATE, { ...SERVER_PARAMS, serverName: "a/b" })).toThrow(
      "Unsafe path parameter"
    );
    expect(() => client.buildUrl(POOL_TEMPLATE, { resourceGroupName: RESOURCE_GROUP })).toThrow(
      "Missing required path parameter"
    );
    const ftpClient = new OrchidClient({ baseUrl: "ftp://example.test", subscriptionId: SUB_ID });
    expect(() => ftpClient.buildUrl(POOL_TEMPLATE, SERVER_PARAMS)).toThrow("Unsupported protocol");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, subscriptionId: SUB_ID, maxRetries: 0 });
    await expect(client.listByServer(SERVER_PARAMS, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("resolves a lazily refreshed token once per request", async () => {
    const { fetch, calls } = mockFetch(() => json(POOL));
    let refreshes = 0;
    const client = createClient({
      fetch,
      subscriptionId: SUB_ID,
      accessToken: async () => {
        refreshes += 1;
        return `token-${refreshes}`;
      },
    });
    await client.get(POOL_PARAMS);
    expect(refreshes).toBe(1);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
    expect(new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).size).toBe(SDK_ENDPOINTS.length);
  });

  test("list_by_server handler executes the SDK call and returns JSON text", async () => {
    const { fetch, calls } = mockFetch(() => json(POOL_LIST));
    const tools = createMcpTools(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const tool = tools.find((entry) => entry.name === "recommended_elastic_pools_list_by_server");
    if (!tool) {
      throw new Error("recommended_elastic_pools_list_by_server tool missing");
    }
    const result = await tool.handler({
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      serverName: SERVER_NAME,
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(POOL_LIST));
    expect(calls[0]?.url.pathname).toBe(POOL_PATH);
  });

  test("get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ code: "NotFound" }, 404));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const invalid = await server.callTool("recommended_elastic_pools_get", {
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      serverName: SERVER_NAME,
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("recommended_elastic_pools_get", {
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      serverName: SERVER_NAME,
      recommendedElasticPoolName: POOL_NAME,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("list_metrics handler dispatches to the metrics endpoint", async () => {
    const { fetch, calls } = mockFetch(() => json(METRICS));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const result = await server.callTool("recommended_elastic_pools_list_metrics", {
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      serverName: SERVER_NAME,
      recommendedElasticPoolName: POOL_NAME,
    });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual(METRICS);
    expect(calls[0]?.url.pathname).toBe(`${POOL_ITEM_PATH}/metrics`);
  });

  test("unknown tools return an error result and listTools enumerates every endpoint", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
