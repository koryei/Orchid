import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type MetricDefinitionList,
  type MetricList,
  type TableService,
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
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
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

const SERVICE_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}" +
  "/providers/Microsoft.Storage.Admin/farms/{farmId}/tableservices/{serviceType}";

const SERVICE_PATH =
  "/subscriptions/sub-1/resourcegroups/System.local" +
  "/providers/Microsoft.Storage.Admin/farms/farm-1/tableservices/default";

const EXPECTED_KEYS = [
  `GET ${SERVICE_TEMPLATE}`,
  `GET ${SERVICE_TEMPLATE}/metricdefinitions`,
  `GET ${SERVICE_TEMPLATE}/metrics`,
];

const SCOPE = {
  subscriptionId: "sub-1",
  resourceGroupName: "System.local",
  farmId: "farm-1",
  serviceType: "default",
};

const TABLE_SERVICE: TableService = {
  id:
    "/subscriptions/sub-1/resourceGroups/System.local/providers/Microsoft.Storage.Admin" +
    "/farms/farm-1/tableservices/default",
  location: "local",
  name: "farm-1/default",
  properties: {
    healthStatus: "Healthy",
    settings: { frontEndHttpListenPort: 11002, frontEndHttpsListenPort: 11102 },
    version: "1.0",
  },
  type: "Microsoft.Storage.Admin/farms/tableservices",
};

const DEFINITIONS: MetricDefinitionList = {
  value: [
    {
      metricAvailabilities: [{ retention: "P1D", timeGrain: "PT1M" }],
      name: { localizedValue: "Availability (TableService)", value: "Availability" },
      primaryAggregationType: "Average",
      unit: "Count",
    },
  ],
};

const METRICS: MetricList = {
  value: [
    {
      endTime: "2018-01-30T19:31:22.8313413Z",
      metricUnit: "CountPerSecond",
      metricValues: [{ average: 7.29, timeStamp: "2018-01-23T00:00:00Z" }],
      name: { localizedValue: "Requests per second (TableFrontEnd)", value: "TableFrontEndRequestsPerSecond" },
      startTime: "2018-01-23T00:00:00Z",
      timeGrain: "P1D",
    },
  ],
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`)).toEqual(
      EXPECTED_KEYS
    );
    expect(SDK_ENDPOINTS.map((endpoint) => endpoint.operationId)).toEqual([
      "TableServices_Get",
      "TableServices_ListMetricDefinitions",
      "TableServices_ListMetrics",
    ]);
  });
});

describe("OrchidClient", () => {
  test("tableServicesGet hits the service path with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json(TABLE_SERVICE));
    const client = new OrchidClient({ fetch });
    const result = await client.tableServicesGet(SCOPE);
    expect(result).toEqual(TABLE_SERVICE);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://adminmanagement.local.azurestack.external");
    expect(url.pathname).toBe(SERVICE_PATH);
    expect(url.searchParams.get("api-version")).toBe("2015-12-01-preview");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("encodes path segments and sends the bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json(TABLE_SERVICE));
    const client = createClient({ fetch, accessToken: "token-value" });
    await client.tableServicesGet({
      ...SCOPE,
      subscriptionId: "sub 1",
      farmId: "farm/1",
      apiVersion: "2015-12-01-preview",
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/sub%201/resourcegroups/System.local" +
        "/providers/Microsoft.Storage.Admin/farms/farm%2F1/tableservices/default"
    );
    expect(url.searchParams.get("api-version")).toBe("2015-12-01-preview");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
  });

  test("metric definition and metric listings hit their sub-paths", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/metricdefinitions") ? json(DEFINITIONS) : json(METRICS)
    );
    const client = new OrchidClient({ fetch });
    expect(await client.tableServicesListMetricDefinitions(SCOPE)).toEqual(DEFINITIONS);
    expect(await client.tableServicesListMetrics(SCOPE)).toEqual(METRICS);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${SERVICE_PATH}/metricdefinitions`);
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(`${SERVICE_PATH}/metrics`);
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(TABLE_SERVICE)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.tableServicesGet(SCOPE)).resolves.toEqual(TABLE_SERVICE);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 503, message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.tableServicesGet(SCOPE).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: 503, message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry a 404 and reports the response body", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "farm not found" }, 404));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    const error = await client.tableServicesGet(SCOPE).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(404);
      expect(error.body).toEqual({ message: "farm not found" });
    }
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON, missing path parameters and unsupported protocols", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.tableServicesGet(SCOPE)).rejects.toThrow("Malformed JSON response");
    expect(() => client.tableServicesGet({ ...SCOPE, serviceType: "" })).toThrow(
      "Missing required path parameter"
    );
    const bad = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => bad.buildUrl(SERVICE_PATH)).toThrow("Unsupported protocol");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(EXPECTED_KEYS);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
      expect(tool.inputSchema.safeParse({ ...SCOPE, serviceType: "other" }).success).toBe(false);
    }
  });

  test("table_services_get handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(TABLE_SERVICE));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "table_services_get");
    if (!tool) {
      throw new Error("table_services_get tool missing");
    }
    const result = await tool.handler(SCOPE);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(TABLE_SERVICE));
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(SERVICE_PATH);
  });

  test("metric tools forward their scope to the matching sub-paths", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/metricdefinitions") ? json(DEFINITIONS) : json(METRICS)
    );
    const server = createMcpServer(new OrchidClient({ fetch }));
    const definitions = await server.callTool("table_services_list_metric_definitions", SCOPE);
    const metrics = await server.callTool("table_services_list_metrics", SCOPE);
    expect(definitions.isError).toBeUndefined();
    expect(definitions.content[0]?.text).toBe(JSON.stringify(DEFINITIONS));
    expect(metrics.isError).toBeUndefined();
    expect(metrics.content[0]?.text).toBe(JSON.stringify(METRICS));
    expect(calls.map((call) => new URL(call.url).pathname)).toEqual([
      `${SERVICE_PATH}/metricdefinitions`,
      `${SERVICE_PATH}/metrics`,
    ]);
  });

  test("validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("table_services_get", { subscriptionId: "sub-1" });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("table_services_get", SCOPE);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("lists tools, serializes results and rejects unknown names", async () => {
    const server = createMcpServer(
      new OrchidClient({ fetch: mockFetch(() => json(TABLE_SERVICE)).fetch })
    );
    const ok = await server.callTool("table_services_get", SCOPE);
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe(JSON.stringify(TABLE_SERVICE));
    expect(server.listTools()).toHaveLength(3);
    expect(server.listTools()[0]?.name).toBe("table_services_get");
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(unknown.content[0]?.text).toContain("Unknown tool");
  });
});
