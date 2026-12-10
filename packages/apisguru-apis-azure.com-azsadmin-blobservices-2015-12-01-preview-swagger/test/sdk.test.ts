import { describe, expect, test } from "bun:test";
import {
  BLOB_SERVICE_METRIC_DEFINITIONS_PATH,
  BLOB_SERVICE_METRICS_PATH,
  BLOB_SERVICE_PATH,
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type BlobService,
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

const BLOB_SERVICE: BlobService = {
  id:
    "/subscriptions/9ad61516-995c-4873-a21f-7e44904f0ed2/resourceGroups/System.local/providers" +
    "/Microsoft.Storage.Admin/farms/3cf03497-c44a-4e51-a56f-3987d88c70af/blobservices/default",
  location: "local",
  name: "3cf03497-c44a-4e51-a56f-3987d88c70af/default",
  type: "Microsoft.Storage.Admin/farms/blobservices",
  properties: {
    version: "1.0",
    healthStatus: "Healthy",
    settings: {
      blobSvcContainerGcInterval: 3600000,
      blobSvcShallowGcInterval: 3600000,
      blobSvcStreamMapMinContainerOccupancyPercent: 80,
      frontEndCallbackThreadsCount: 1600,
      frontEndHttpListenPort: 11000,
      frontEndHttpsListenPort: 11100,
    },
  },
};

const METRIC_DEFINITIONS: MetricDefinitionList = {
  value: [
    {
      name: { localizedValue: "End-to-end latency (BlobService)", value: "E2ELatency" },
      primaryAggregationType: "Average",
      unit: "Count",
      metricAvailabilities: [
        { retention: "P1D", timeGrain: "PT1M" },
        { retention: "P10D", timeGrain: "PT1H" },
      ],
    },
  ],
};

const METRICS: MetricList = {
  value: [
    {
      startTime: "2018-01-23T00:00:00Z",
      endTime: "2018-01-30T19:31:02.3087124Z",
      timeGrain: "P1D",
      metricUnit: "Count",
      name: { localizedValue: "End-to-end latency (BlobService)", value: "E2ELatency" },
      metricValues: [{ average: 3.37839472205425, timeStamp: "2018-01-23T00:00:00Z" }],
    },
  ],
};

const TARGET = {
  subscriptionId: "9ad61516-995c-4873-a21f-7e44904f0ed2",
  resourceGroupName: "System.local",
  farmId: "3cf03497-c44a-4e51-a56f-3987d88c70af",
};

const CONCRETE_BASE =
  "/subscriptions/9ad61516-995c-4873-a21f-7e44904f0ed2/resourcegroups/System.local" +
  "/providers/Microsoft.Storage.Admin/farms/3cf03497-c44a-4e51-a56f-3987d88c70af" +
  "/blobservices/default";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toEqual([
      `GET ${BLOB_SERVICE_PATH}`,
      `GET ${BLOB_SERVICE_METRIC_DEFINITIONS_PATH}`,
      `GET ${BLOB_SERVICE_METRICS_PATH}`,
    ]);
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("blobServicesGet requests the BLOB service with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json(BLOB_SERVICE));
    const client = new OrchidClient({ fetch });
    const result = await client.blobServicesGet(TARGET);
    expect(result).toEqual(BLOB_SERVICE);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://adminmanagement.local.azurestack.external");
    expect(url.pathname).toBe(CONCRETE_BASE);
    expect(url.searchParams.get("api-version")).toBe("2015-12-01-preview");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("blobServicesListMetricDefinitions hits the metricdefinitions path", async () => {
    const { fetch, calls } = mockFetch(() => json(METRIC_DEFINITIONS));
    const client = createClient({ fetch, apiVersion: "2020-01-01" });
    const result = await client.blobServicesListMetricDefinitions(TARGET);
    expect(result).toEqual(METRIC_DEFINITIONS);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`${CONCRETE_BASE}/metricdefinitions`);
    expect(url.searchParams.get("api-version")).toBe("2020-01-01");
  });

  test("blobServicesListMetrics hits the metrics path and encodes path params", async () => {
    const { fetch, calls } = mockFetch(() => json(METRICS));
    const client = new OrchidClient({ fetch });
    const result = await client.blobServicesListMetrics({
      ...TARGET,
      resourceGroupName: "System local",
    });
    expect(result).toEqual(METRICS);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/9ad61516-995c-4873-a21f-7e44904f0ed2/resourcegroups/System%20local" +
        "/providers/Microsoft.Storage.Admin/farms/3cf03497-c44a-4e51-a56f-3987d88c70af" +
        "/blobservices/default/metrics"
    );
  });

  test("sends the bearer token as an Authorization header", async () => {
    const { fetch, calls } = mockFetch(() => json(BLOB_SERVICE));
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    await client.blobServicesGet(TARGET);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "1" }) : json(BLOB_SERVICE)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.blobServicesGet(TARGET)).resolves.toEqual(BLOB_SERVICE);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "503", message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.blobServicesListMetrics(TARGET).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "503", message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 4xx errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "NotFound" }, 404));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.blobServicesGet(TARGET)).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.blobServicesGet(TARGET)).rejects.toThrow("Malformed JSON response");
  });

  test("rejects unsafe path parameters and unsupported protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/blobservices")).toThrow("Unsupported protocol");
    const httpsClient = new OrchidClient();
    expect(() => httpsClient.blobServicesGet({ ...TARGET, farmId: "../secrets" })).toThrow(
      "Unsafe path parameter"
    );
    expect(() => httpsClient.blobServicesGet({ ...TARGET, subscriptionId: "" })).toThrow(
      "Missing required path parameter"
    );
    expect(() => httpsClient.buildPath("/blobservices/{serviceType}", {})).toThrow(
      "Missing required path parameter"
    );
  });

  test("rejects CRLF injection in header values before any request", async () => {
    const { fetch, calls } = mockFetch(() => json(BLOB_SERVICE));
    const injected = new OrchidClient({ fetch, headers: { "X-Trace": "bad\r\nInjected: 1" } });
    await expect(injected.blobServicesGet(TARGET)).rejects.toThrow("Invalid CRLF sequence");
    expect(calls).toHaveLength(0);
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.blobServicesGet(TARGET, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual([
      `GET ${BLOB_SERVICE_PATH}`,
      `GET ${BLOB_SERVICE_METRIC_DEFINITIONS_PATH}`,
      `GET ${BLOB_SERVICE_METRICS_PATH}`,
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("blob_services_get handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(BLOB_SERVICE));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "blob_services_get");
    if (!tool) {
      throw new Error("blob_services_get tool missing");
    }
    const result = await tool.handler(TARGET);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(BLOB_SERVICE));
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(CONCRETE_BASE);
  });

  test("metric tools dispatch to their own endpoints", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/metrics") ? json(METRICS) : json(METRIC_DEFINITIONS)
    );
    const server = createMcpServer(new OrchidClient({ fetch }));
    const definitions = await server.callTool("blob_services_list_metric_definitions", TARGET);
    expect(definitions.content[0]?.text).toBe(JSON.stringify(METRIC_DEFINITIONS));
    const metrics = await server.callTool("blob_services_list_metrics", TARGET);
    expect(metrics.content[0]?.text).toBe(JSON.stringify(METRICS));
    const paths = calls.map((call) => new URL(call.url).pathname);
    expect(paths).toEqual([`${CONCRETE_BASE}/metricdefinitions`, `${CONCRETE_BASE}/metrics`]);
  });

  test("callTool validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ code: "Unauthorized", message: "nope" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("blob_services_get", { subscriptionId: "subid" });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("blob_services_get", TARGET);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("listTools mirrors the catalogue and unknown tools error", async () => {
    const { fetch } = mockFetch(() => json(BLOB_SERVICE));
    const server = createMcpServer(new OrchidClient({ fetch }));
    expect(server.listTools()).toHaveLength(3);
    expect(server.tools).toHaveLength(3);
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(unknown.content[0]?.text).toContain("Unknown tool");
    const ok = await server.callTool("blob_services_get", TARGET);
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe(JSON.stringify(BLOB_SERVICE));
  });

  test("rejects extra properties and invalid enum values on tool input schemas", async () => {
    const { fetch, calls } = mockFetch(() => json(BLOB_SERVICE));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools[0];
    if (!tool) {
      throw new Error("blob_services_get tool missing");
    }
    const extra = await tool.handler({ ...TARGET, extra: true });
    expect(extra.isError).toBe(true);
    const badEnum = await tool.handler({ ...TARGET, serviceType: "not-a-service-type" });
    expect(badEnum.isError).toBe(true);
    expect(calls).toHaveLength(0);
  });
});
