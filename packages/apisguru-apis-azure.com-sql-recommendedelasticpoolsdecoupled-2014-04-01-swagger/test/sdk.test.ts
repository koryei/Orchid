import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers });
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

const SUBSCRIPTION_ID = "00000000-1111-2222-3333-444444444444";
const RESOURCE_GROUP = "sqlcrudtest-6852";
const SERVER = "sqlcrudtest-2080";
const POOL = "ElasticPool1";

const TEMPLATE_PREFIX =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/recommendedElasticPools";

const REAL_PREFIX = `/subscriptions/${SUBSCRIPTION_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Sql/servers/${SERVER}/recommendedElasticPools`;

const pathParams = {
  subscriptionId: SUBSCRIPTION_ID,
  resourceGroupName: RESOURCE_GROUP,
  serverName: SERVER,
};

const poolListBody = {
  value: [
    {
      id: `${REAL_PREFIX}/${POOL}`,
      name: POOL,
      type: "Microsoft.Sql/servers/recommendedElasticPools",
      properties: {
        databaseDtuMax: 200.5,
        databaseDtuMin: 100.6,
        databaseEdition: "Standard",
        dtu: 1000,
      },
    },
  ],
};

const poolBody = {
  id: `${REAL_PREFIX}/${POOL}`,
  name: POOL,
  type: "Microsoft.Sql/servers/recommendedElasticPools",
  properties: {
    databaseEdition: "Standard",
    observationPeriodStart: "2014-11-01T00:00:00Z",
    observationPeriodEnd: "2014-11-15T00:00:00Z",
    maxObservedStorageMB: 350,
    metrics: [{ dateTime: "2015-04-01T00:00:00Z", dtu: 100.5, sizeGB: 15.4 }],
  },
};

const metricsBody = {
  value: [
    { dateTime: "2017-07-24T12:00:00Z", dtu: 0.01758824557626567, sizeGB: 0.921875 },
    { dateTime: "2017-07-25T12:00:00Z", dtu: 0.018937532104510685, sizeGB: 0.921875 },
  ],
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      `GET ${TEMPLATE_PREFIX}`,
      `GET ${TEMPLATE_PREFIX}/{recommendedElasticPoolName}`,
      `GET ${TEMPLATE_PREFIX}/{recommendedElasticPoolName}/metrics`,
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("recommendedElasticPoolsListByServer hits the collection path with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json(poolListBody));
    const client = new OrchidClient({ fetch, accessToken: "token-123" });
    const result = await client.recommendedElasticPoolsListByServer(pathParams);
    expect(result.value).toHaveLength(1);
    expect(result.value[0]?.name).toBe(POOL);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(REAL_PREFIX);
    expect(url.searchParams.get("api-version")).toBe("2014-04-01");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
  });

  test("recommendedElasticPoolsGet resolves the pool name into the path", async () => {
    const { fetch, calls } = mockFetch(() => json(poolBody));
    const client = createClient({ fetch, baseUrl: "https://example.test/arm/" });
    const pool = await client.recommendedElasticPoolsGet({
      ...pathParams,
      recommendedElasticPoolName: POOL,
    });
    expect(pool.name).toBe(POOL);
    expect(pool.properties?.databaseEdition).toBe("Standard");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe(`/arm${REAL_PREFIX}/${POOL}`);
  });

  test("recommendedElasticPoolsListMetrics appends /metrics and honours per-call api-version", async () => {
    const { fetch, calls } = mockFetch(() => json(metricsBody));
    const client = new OrchidClient({ fetch });
    const result = await client.recommendedElasticPoolsListMetrics(
      { ...pathParams, recommendedElasticPoolName: POOL },
      { apiVersion: "2014-04-02" }
    );
    expect(result.value).toHaveLength(2);
    expect(result.value[1]?.dtu).toBeCloseTo(0.018937532104510685);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`${REAL_PREFIX}/${POOL}/metrics`);
    expect(url.searchParams.get("api-version")).toBe("2014-04-02");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(poolListBody)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.recommendedElasticPoolsListByServer(pathParams);
    expect(result.value).toHaveLength(1);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .recommendedElasticPoolsGet({ ...pathParams, recommendedElasticPoolName: POOL })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "forbidden" }, 403));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.recommendedElasticPoolsListByServer(pathParams)).rejects.toThrow(
      "HTTP 403"
    );
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.recommendedElasticPoolsListByServer(pathParams)).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.recommendedElasticPoolsListByServer(pathParams, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });

  test("rejects unsafe path parameters and unsupported protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl(TEMPLATE_PREFIX, pathParams)).toThrow("Unsupported protocol");
    const httpsClient = new OrchidClient();
    expect(() =>
      httpsClient.buildUrl(TEMPLATE_PREFIX, { ...pathParams, serverName: "../etc/passwd" })
    ).toThrow("Unsafe path parameter");
    expect(() =>
      httpsClient.buildUrl(TEMPLATE_PREFIX, { subscriptionId: SUBSCRIPTION_ID })
    ).toThrow("Missing required path parameter");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual([
      `GET ${TEMPLATE_PREFIX}`,
      `GET ${TEMPLATE_PREFIX}/{recommendedElasticPoolName}`,
      `GET ${TEMPLATE_PREFIX}/{recommendedElasticPoolName}/metrics`,
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("recommended_elastic_pools_get handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(poolBody));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "recommended_elastic_pools_get");
    if (!tool) {
      throw new Error("recommended_elastic_pools_get tool missing");
    }
    const result = await tool.handler({ ...pathParams, recommendedElasticPoolName: POOL });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}").name).toBe(POOL);
    expect(calls).toHaveLength(1);
  });

  test("recommended_elastic_pools_list_metrics handler forwards the api-version", async () => {
    const { fetch, calls } = mockFetch(() => json(metricsBody));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("recommended_elastic_pools_list_metrics", {
      ...pathParams,
      recommendedElasticPoolName: POOL,
      apiVersion: "2014-04-01",
    });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}").value).toHaveLength(2);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`${REAL_PREFIX}/${POOL}/metrics`);
  });

  test("handlers validate input and report HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "forbidden" }, 403));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("recommended_elastic_pools_list_by_server", {
      subscriptionId: "",
      resourceGroupName: RESOURCE_GROUP,
      serverName: SERVER,
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("recommended_elastic_pools_list_by_server", pathParams);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(3);
  });
});
