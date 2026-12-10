import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type Farm,
  type FarmList,
  type FetchLike,
  type MetricDefinitionList,
  type MetricList,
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

const FARMS_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Storage.Admin/farms";
const FARM_TEMPLATE = `${FARMS_TEMPLATE}/{farmId}`;

const FARMS_PATH =
  "/subscriptions/sub-1/resourcegroups/System.local/providers/Microsoft.Storage.Admin/farms";
const FARM_PATH = `${FARMS_PATH}/farm-1`;

const EXPECTED_KEYS = [
  `GET ${FARMS_TEMPLATE}`,
  `GET ${FARM_TEMPLATE}`,
  `PATCH ${FARM_TEMPLATE}`,
  `PUT ${FARM_TEMPLATE}`,
  `GET ${FARM_TEMPLATE}/metricdefinitions`,
  `GET ${FARM_TEMPLATE}/metrics`,
  `POST ${FARM_TEMPLATE}/ondemandgc`,
  `GET ${FARM_TEMPLATE}/operationresults/{operationId}`,
];

const SCOPE = {
  subscriptionId: "sub-1",
  resourceGroupName: "System.local",
  farmId: "farm-1",
};

const FARM: Farm = {
  id: "/subscriptions/sub-1/resourceGroups/System.local/providers/Microsoft.Storage.Admin/farms/farm-1",
  location: "local",
  name: "farm-1",
  properties: {
    farmId: "farm-1",
    settings: { bandwidthThrottleIsEnabled: false, defaultEgressThresholdInGbps: 3 },
    settingsStore: "AzS-ACS01.azurestack.local:19000",
    version: "2015-12-01-preview",
  },
  type: "Microsoft.Storage.Admin/farms",
};

const FARM_LIST: FarmList = { value: [FARM] };

const DEFINITIONS: MetricDefinitionList = {
  value: [
    { name: { value: "ProcessorTime" }, primaryAggregationType: "Average", unit: "Count" },
  ],
};

const METRICS: MetricList = {
  value: [{ metricUnit: "Count", metricValues: [{ average: 1.5 }] }],
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`)).toEqual(
      EXPECTED_KEYS
    );
    expect(SDK_ENDPOINTS.map((endpoint) => endpoint.operationId)).toEqual([
      "Farms_List",
      "Farms_Get",
      "Farms_Update",
      "Farms_Create",
      "Farms_ListMetricDefinitions",
      "Farms_ListMetrics",
      "Farms_StartGarbageCollection",
      "Farms_GetGarbageCollectionState",
    ]);
  });
});

describe("OrchidClient", () => {
  test("farmsList hits the collection path with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json(FARM_LIST));
    const client = new OrchidClient({ fetch });
    const result = await client.farmsList({
      subscriptionId: "sub-1",
      resourceGroupName: "System.local",
    });
    expect(result).toEqual(FARM_LIST);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://adminmanagement.local.azurestack.external");
    expect(url.pathname).toBe(FARMS_PATH);
    expect(url.searchParams.get("api-version")).toBe("2015-12-01-preview");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("farmsGet encodes path segments and sends the bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json(FARM));
    const client = createClient({ fetch, accessToken: "token-value" });
    const result = await client.farmsGet({
      subscriptionId: "sub 1",
      resourceGroupName: "System.local",
      farmId: "farm/1",
      apiVersion: "2015-12-01-preview",
    });
    expect(result).toEqual(FARM);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/sub%201/resourcegroups/System.local/providers/Microsoft.Storage.Admin/farms/farm%2F1"
    );
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
  });

  test("farmsUpdate PATCHes and farmsCreate PUTs JSON bodies", async () => {
    const { fetch, calls } = mockFetch(() => json(FARM));
    const client = new OrchidClient({ fetch });
    await client.farmsUpdate({ ...SCOPE, body: FARM });
    await client.farmsCreate({
      ...SCOPE,
      body: { location: "local", properties: { settingAccessString: "store:19000" } },
    });
    expect(calls.map((call) => call.method)).toEqual(["PATCH", "PUT"]);
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(FARM);
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual({
      location: "local",
      properties: { settingAccessString: "store:19000" },
    });
  });

  test("farmsListMetricDefinitions and farmsListMetrics hit their sub-paths", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/metricdefinitions") ? json(DEFINITIONS) : json(METRICS)
    );
    const client = new OrchidClient({ fetch });
    expect(await client.farmsListMetricDefinitions(SCOPE)).toEqual(DEFINITIONS);
    expect(await client.farmsListMetrics(SCOPE)).toEqual(METRICS);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${FARM_PATH}/metricdefinitions`);
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(`${FARM_PATH}/metrics`);
  });

  test("farmsStartGarbageCollection POSTs and farmsGetGarbageCollectionState returns the state", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/ondemandgc") ? new Response(null, { status: 202 }) : json("Failed?")
    );
    const client = new OrchidClient({ fetch });
    expect(await client.farmsStartGarbageCollection(SCOPE)).toBeUndefined();
    expect(await client.farmsGetGarbageCollectionState({ ...SCOPE, operationId: "op/1" })).toBe(
      "Failed?"
    );
    expect(calls.map((call) => call.method)).toEqual(["POST", "GET"]);
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(`${FARM_PATH}/operationresults/op%2F1`);
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(FARM)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.farmsGet(SCOPE)).resolves.toEqual(FARM);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 503, message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.farmsGet(SCOPE).catch((err: unknown) => err);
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
    const error = await client.farmsGet(SCOPE).catch((err: unknown) => err);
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
    await expect(client.farmsGet(SCOPE)).rejects.toThrow("Malformed JSON response");
    expect(() => client.farmsGet({ ...SCOPE, farmId: "" })).toThrow(
      "Missing required path parameter"
    );
    const bad = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => bad.buildUrl(FARMS_PATH)).toThrow("Unsupported protocol");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(EXPECTED_KEYS);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("farms_get handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(FARM));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "farms_get");
    if (!tool) {
      throw new Error("farms_get tool missing");
    }
    const result = await tool.handler(SCOPE);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(FARM));
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(FARM_PATH);
  });

  test("farms_create handler forwards the validated body", async () => {
    const { fetch, calls } = mockFetch(() => json(FARM));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("farms_create", {
      ...SCOPE,
      body: { location: "local", properties: { settingAccessString: "store:19000" } },
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      location: "local",
      properties: { settingAccessString: "store:19000" },
    });
  });

  test("validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("farms_list", { subscriptionId: "sub-1" });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("farms_list", {
      subscriptionId: "sub-1",
      resourceGroupName: "System.local",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("lists tools, serializes results and rejects unknown names", async () => {
    const server = createMcpServer(
      new OrchidClient({ fetch: mockFetch(() => json(FARM_LIST)).fetch })
    );
    const ok = await server.callTool("farms_list", {
      subscriptionId: "sub-1",
      resourceGroupName: "System.local",
    });
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe(JSON.stringify(FARM_LIST));
    expect(server.listTools()).toHaveLength(8);
    expect(server.listTools()[0]?.name).toBe("farms_list");
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(unknown.content[0]?.text).toContain("Unknown tool");
  });
});
