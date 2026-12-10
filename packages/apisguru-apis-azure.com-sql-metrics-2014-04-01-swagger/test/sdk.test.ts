import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";
import {
  DATABASE_NAME,
  DATABASE_TEMPLATE,
  ELASTIC_POOL_NAME,
  ELASTIC_POOL_TEMPLATE,
  FILTER,
  METRIC_DEFINITIONS,
  METRICS,
  RESOURCE_GROUP,
  SERVER_NAME,
  SUB_ID,
} from "./fixtures";

interface Recorded {
  url: URL;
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
      url,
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

const DATABASE_PARAMS = {
  resourceGroupName: RESOURCE_GROUP,
  serverName: SERVER_NAME,
  databaseName: DATABASE_NAME,
} as const;

const ELASTIC_POOL_PARAMS = {
  resourceGroupName: RESOURCE_GROUP,
  serverName: SERVER_NAME,
  elasticPoolName: ELASTIC_POOL_NAME,
} as const;

const DATABASE_URL_PATH = `/subscriptions/${SUB_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Sql/servers/${SERVER_NAME}/databases/${DATABASE_NAME}`;
const ELASTIC_POOL_URL_PATH = `/subscriptions/${SUB_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Sql/servers/${SERVER_NAME}/elasticPools/${ELASTIC_POOL_NAME}`;

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toEqual([
      `GET ${DATABASE_TEMPLATE}/metricDefinitions`,
      `GET ${DATABASE_TEMPLATE}/metrics`,
      `GET ${ELASTIC_POOL_TEMPLATE}/metricDefinitions`,
      `GET ${ELASTIC_POOL_TEMPLATE}/metrics`,
    ]);
    expect(new Set(SDK_ENDPOINTS.map((entry) => entry.operationId)).size).toBe(4);
    expect(SDK_ENDPOINTS.every((entry) => entry.method === "GET")).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listDatabaseMetricDefinitions hits the database metricDefinitions path", async () => {
    const { fetch, calls } = mockFetch(() => json(METRIC_DEFINITIONS));
    const client = new OrchidClient({ fetch, accessToken: "token-123", subscriptionId: SUB_ID });
    const result = await client.listDatabaseMetricDefinitions(DATABASE_PARAMS);
    expect(result).toEqual(METRIC_DEFINITIONS);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url.origin).toBe("https://management.azure.com");
    expect(calls[0]?.url.pathname).toBe(`${DATABASE_URL_PATH}/metricDefinitions`);
    expect(calls[0]?.url.searchParams.get("api-version")).toBe("2014-04-01");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
  });

  test("listDatabaseMetrics forwards the OData $filter query parameter", async () => {
    const { fetch, calls } = mockFetch(() => json(METRICS));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const result = await client.listDatabaseMetrics({ ...DATABASE_PARAMS, filter: FILTER });
    expect(result.value[0]?.name?.value).toBe("cpu_percent");
    expect(calls[0]?.url.pathname).toBe(`${DATABASE_URL_PATH}/metrics`);
    expect(calls[0]?.url.searchParams.get("$filter")).toBe(FILTER);
    expect(calls[0]?.url.searchParams.get("api-version")).toBe("2014-04-01");
  });

  test("listElasticPoolMetricDefinitions and listElasticPoolMetrics target the elastic pool paths", async () => {
    const { fetch, calls } = mockFetch((url) =>
      json(url.pathname.endsWith("/metrics") ? METRICS : METRIC_DEFINITIONS)
    );
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const definitions = await client.listElasticPoolMetricDefinitions(ELASTIC_POOL_PARAMS);
    expect(definitions.value[0]?.primaryAggregationType).toBe("Average");
    const metrics = await client.listElasticPoolMetrics({ ...ELASTIC_POOL_PARAMS, filter: FILTER });
    expect(metrics.value).toHaveLength(1);
    expect(calls.map((call) => call.url.pathname)).toEqual([
      `${ELASTIC_POOL_URL_PATH}/metricDefinitions`,
      `${ELASTIC_POOL_URL_PATH}/metrics`,
    ]);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ code: "429" }, 429, { "Retry-After": "0" }) : json(METRICS)
    );
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listDatabaseMetrics({ ...DATABASE_PARAMS, filter: FILTER })).resolves.toEqual(METRICS);
    expect(calls).toHaveLength(2);
  });

  test("surfaces ApiError when retries are exhausted on 503", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "ServiceUnavailable" }, 503));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listDatabaseMetricDefinitions(DATABASE_PARAMS).catch((err: unknown) => err);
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
    await expect(client.listElasticPoolMetrics({ ...ELASTIC_POOL_PARAMS, filter: FILTER })).rejects.toThrow(
      "HTTP 404"
    );
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, maxRetries: 0 });
    await expect(client.listDatabaseMetricDefinitions(DATABASE_PARAMS)).rejects.toThrow("Malformed JSON response");
  });

  test("blocks path traversal, missing parameters and non-http base URLs", () => {
    const client = new OrchidClient({ subscriptionId: SUB_ID });
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}/x", { subscriptionId: "../other" })).toThrow(
      "Unsafe path parameter"
    );
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}/x", { subscriptionId: "a/b" })).toThrow(
      "Unsafe path parameter"
    );
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}/x", { subscriptionId: "" })).toThrow(
      "Missing required path parameter"
    );
    const ftpClient = new OrchidClient({ baseUrl: "ftp://example.test", subscriptionId: SUB_ID });
    expect(() => ftpClient.buildUrl("/servers")).toThrow("Unsupported protocol");
  });

  test("rejects unsafe header values", async () => {
    const { fetch } = mockFetch(() => json(METRICS));
    const client = new OrchidClient({
      fetch,
      subscriptionId: SUB_ID,
      headers: { "X-Injected": "value\r\nHost: evil.test" },
      maxRetries: 0,
    });
    await expect(client.listDatabaseMetrics({ ...DATABASE_PARAMS, filter: FILTER })).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, subscriptionId: SUB_ID, maxRetries: 0 });
    await expect(client.listDatabaseMetricDefinitions(DATABASE_PARAMS, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });

  test("resolves a lazily refreshed token once per request", async () => {
    const { fetch, calls } = mockFetch(() => json(METRICS));
    let refreshes = 0;
    const client = createClient({
      fetch,
      subscriptionId: SUB_ID,
      accessToken: async () => {
        refreshes += 1;
        return `token-${refreshes}`;
      },
    });
    await client.listDatabaseMetrics({ ...DATABASE_PARAMS, filter: FILTER });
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

  test("databases_list_metric_definitions handler executes the SDK call and returns JSON text", async () => {
    const { fetch } = mockFetch(() => json(METRIC_DEFINITIONS));
    const tools = createMcpTools(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const tool = tools.find((entry) => entry.name === "databases_list_metric_definitions");
    if (!tool) {
      throw new Error("databases_list_metric_definitions tool missing");
    }
    const result = await tool.handler({
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      serverName: SERVER_NAME,
      databaseName: DATABASE_NAME,
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(METRIC_DEFINITIONS));
  });

  test("databases_list_metrics validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ code: "NotFound" }, 404));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const invalid = await server.callTool("databases_list_metrics", {
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      serverName: SERVER_NAME,
      databaseName: DATABASE_NAME,
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("databases_list_metrics", {
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      serverName: SERVER_NAME,
      databaseName: DATABASE_NAME,
      filter: FILTER,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("elastic pool tools dispatch to the right endpoints", async () => {
    const { fetch, calls } = mockFetch((url) => json(url.pathname.endsWith("/metrics") ? METRICS : METRIC_DEFINITIONS));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const base = {
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      serverName: SERVER_NAME,
      elasticPoolName: ELASTIC_POOL_NAME,
    };
    const definitions = await server.callTool("elastic_pools_list_metric_definitions", base);
    expect(definitions.isError).toBeUndefined();
    const metrics = await server.callTool("elastic_pools_list_metrics", { ...base, filter: FILTER });
    expect(metrics.isError).toBeUndefined();
    expect(JSON.parse(metrics.content[0]?.text ?? "{}").value).toHaveLength(1);
    expect(calls.map((call) => call.url.pathname)).toEqual([
      `${ELASTIC_POOL_URL_PATH}/metricDefinitions`,
      `${ELASTIC_POOL_URL_PATH}/metrics`,
    ]);
    expect(calls[1]?.url.searchParams.get("$filter")).toBe(FILTER);
  });

  test("unknown tools return an error result and listTools enumerates every endpoint", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
