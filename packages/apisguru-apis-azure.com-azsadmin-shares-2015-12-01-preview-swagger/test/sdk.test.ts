import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type MetricDefinitionList,
  type MetricList,
  type Share,
  type ShareList,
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
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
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

const SHARES_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Storage.Admin/farms/{farmId}/shares";
const SHARE_TEMPLATE = `${SHARES_TEMPLATE}/{shareName}`;

const SHARES_PATH =
  "/subscriptions/sub-1/resourcegroups/System.local/providers/Microsoft.Storage.Admin/farms/farm-1/shares";
const SHARE_PATH = `${SHARES_PATH}/share-1`;

const EXPECTED_KEYS = [
  `GET ${SHARES_TEMPLATE}`,
  `GET ${SHARE_TEMPLATE}`,
  `GET ${SHARE_TEMPLATE}/metricdefinitions`,
  `GET ${SHARE_TEMPLATE}/metrics`,
];

const SCOPE = {
  subscriptionId: "sub-1",
  resourceGroupName: "System.local",
  farmId: "farm-1",
  shareName: "share-1",
};

const SHARE: Share = {
  id: "/subscriptions/sub-1/resourceGroups/System.local/providers/Microsoft.Storage.Admin/farms/farm-1/shares/share-1",
  location: "local",
  name: "farm-1/share-1",
  properties: {
    freeCapacity: 2327667589120,
    healthStatus: "Healthy",
    shareName: "share-1",
    totalCapacity: 2728176648192,
    uncPath: "\\\\fileserver\\share-1",
    usedCapacity: 400509059072,
  },
  type: "Microsoft.Storage.Admin/farms/shares",
};

const SHARE_LIST: ShareList = [SHARE];

const DEFINITIONS: MetricDefinitionList = {
  value: [{ name: { value: "TotalCapacity" }, primaryAggregationType: "Average", unit: "Count" }],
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
      "Shares_List",
      "Shares_Get",
      "Shares_ListMetricDefinitions",
      "Shares_ListMetrics",
    ]);
  });
});

describe("OrchidClient", () => {
  test("sharesList hits the collection path with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json(SHARE_LIST));
    const client = new OrchidClient({ fetch });
    const result = await client.sharesList({
      subscriptionId: "sub-1",
      resourceGroupName: "System.local",
      farmId: "farm-1",
    });
    expect(result).toEqual(SHARE_LIST);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://adminmanagement.local.azurestack.external");
    expect(url.pathname).toBe(SHARES_PATH);
    expect(url.searchParams.get("api-version")).toBe("2015-12-01-preview");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("sharesGet encodes path segments and sends the bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json(SHARE));
    const client = createClient({ fetch, accessToken: "token-value" });
    const result = await client.sharesGet({
      subscriptionId: "sub 1",
      resourceGroupName: "System.local",
      farmId: "farm-1",
      shareName: "||SU1FileServer.azurestack.local|SU1_ObjStore",
      apiVersion: "2015-12-01-preview",
    });
    expect(result).toEqual(SHARE);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/sub%201/resourcegroups/System.local/providers/Microsoft.Storage.Admin/farms/farm-1/shares/%7C%7CSU1FileServer.azurestack.local%7CSU1_ObjStore"
    );
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
  });

  test("sharesListMetricDefinitions and sharesListMetrics hit their sub-paths", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/metricdefinitions") ? json(DEFINITIONS) : json(METRICS)
    );
    const client = new OrchidClient({ fetch });
    expect(await client.sharesListMetricDefinitions(SCOPE)).toEqual(DEFINITIONS);
    expect(await client.sharesListMetrics(SCOPE)).toEqual(METRICS);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${SHARE_PATH}/metricdefinitions`);
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(`${SHARE_PATH}/metrics`);
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(SHARE)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.sharesGet(SCOPE)).resolves.toEqual(SHARE);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 503, message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.sharesGet(SCOPE).catch((err: unknown) => err);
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
    const error = await client.sharesGet(SCOPE).catch((err: unknown) => err);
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
    await expect(client.sharesGet(SCOPE)).rejects.toThrow("Malformed JSON response");
    expect(() => client.sharesGet({ ...SCOPE, shareName: "" })).toThrow(
      "Missing required path parameter"
    );
    const bad = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => bad.buildUrl(SHARES_PATH)).toThrow("Unsupported protocol");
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

  test("shares_get handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(SHARE));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "shares_get");
    if (!tool) {
      throw new Error("shares_get tool missing");
    }
    const result = await tool.handler(SCOPE);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(SHARE));
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(SHARE_PATH);
  });

  test("shares_list_metrics handler forwards the share scope", async () => {
    const { fetch, calls } = mockFetch(() => json(METRICS));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("shares_list_metrics", SCOPE);
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("GET");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${SHARE_PATH}/metrics`);
  });

  test("validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("shares_list", { subscriptionId: "sub-1" });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("shares_list", {
      subscriptionId: "sub-1",
      resourceGroupName: "System.local",
      farmId: "farm-1",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("lists tools, serializes results and rejects unknown names", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json(SHARE_LIST)).fetch }));
    const ok = await server.callTool("shares_list", {
      subscriptionId: "sub-1",
      resourceGroupName: "System.local",
      farmId: "farm-1",
    });
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe(JSON.stringify(SHARE_LIST));
    expect(server.listTools()).toHaveLength(4);
    expect(server.listTools()[0]?.name).toBe("shares_list");
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(unknown.content[0]?.text).toContain("Unknown tool");
  });
});
