import { describe, expect, test } from "bun:test";
import {
  ApiError,
  MonitorMetricsClient,
  SDK_ENDPOINTS,
  buildPath,
  createClient,
  sanitizePathParam,
} from "../src/client.js";
import { MCP_TOOLS, MetricsListInput, createTools, findTool } from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
}

const METRICS_PATH = "/subscriptions/sub-1/resourceGroups/rg/providers/Microsoft.Storage/storageAccounts/acct";

const METRICS_RESPONSE = {
  cost: 0,
  interval: "PT1M",
  namespace: "Microsoft.Storage/storageAccounts/blobServices",
  resourceregion: "eastus2",
  timespan: "2017-04-14T02:20:00Z/2017-04-14T04:20:00Z",
  value: [
    {
      id: `${METRICS_PATH}/blobServices/default/providers/Microsoft.Insights/metrics/BlobCapacity`,
      name: { localizedValue: "Blob Capacity", value: "BlobCapacity" },
      type: "Microsoft.Insights/metrics",
      unit: "Bytes",
      timeseries: [
        {
          data: [{ average: 245, count: 1, timeStamp: "2017-04-14T02:23:00Z" }],
          metadatavalues: [{ name: { localizedValue: "blobtype", value: "blobtype" }, value: "BlockBlob" }],
        },
      ],
    },
  ],
};

const ERROR_RESPONSE = { code: "BadRequest", message: "The request had invalid parameters." };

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
    calls.push({ url: String(input), method: init?.method ?? "GET" });
    return queue.shift() ?? jsonResponse({ error: "unexpected call" }, 500);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

describe("endpoint manifest", () => {
  test("SDK_ENDPOINTS covers the Metrics_List operation", () => {
    expect(SDK_ENDPOINTS.length).toBe(1);
    const entry = SDK_ENDPOINTS[0];
    expect(entry?.method).toBe("GET");
    expect(entry?.path).toBe("/{resourceUri}/providers/microsoft.insights/metrics");
    expect(entry?.operationId).toBe("Metrics_List");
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
    expect(findTool("monitor_metrics_list")?.operationId).toBe("Metrics_List");
    expect(findTool("missing_tool")).toBeUndefined();
  });
});

describe("path handling", () => {
  test("buildPath substitutes the resourceUri parameter", () => {
    expect(
      buildPath("/{resourceUri}/providers/microsoft.insights/metrics", { resourceUri: METRICS_PATH })
    ).toBe(`${METRICS_PATH}/providers/microsoft.insights/metrics`);
  });

  test("buildPath throws on a missing parameter", () => {
    expect(() => buildPath("/{resourceUri}/providers/microsoft.insights/metrics", {})).toThrow(
      "Missing required path parameter"
    );
  });

  test("sanitizePathParam blocks traversal, encoded dots, CRLF and empty values", () => {
    expect(sanitizePathParam(METRICS_PATH)).toBe(METRICS_PATH);
    expect(() => sanitizePathParam("../../etc/passwd")).toThrow("Unsafe path parameter");
    expect(() => sanitizePathParam("a%2eb")).toThrow("Unsafe path parameter");
    expect(() => sanitizePathParam("a\r\nb")).toThrow("Unsafe path parameter");
    expect(() => sanitizePathParam("a\\b")).toThrow("Unsafe path parameter");
    expect(() => sanitizePathParam("")).toThrow("Unsafe path parameter");
  });
});

describe("MonitorMetricsClient", () => {
  test("listMetrics calls the metrics endpoint with the api-version", async () => {
    const mock = makeFetch([jsonResponse(METRICS_RESPONSE)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.listMetrics({ resourceUri: METRICS_PATH });

    expect(result?.value[0]?.name.value).toBe("BlobCapacity");
    const call = mock.calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(`${METRICS_PATH}/providers/microsoft.insights/metrics`);
    expect(url.searchParams.get("api-version")).toBe("2018-01-01");
  });

  test("listMetrics forwards every optional query parameter", async () => {
    const mock = makeFetch([jsonResponse(METRICS_RESPONSE)]);
    const client = new MonitorMetricsClient({ fetch: mock.fetch, baseUrl: "https://example.test" });
    await client.listMetrics({
      resourceUri: METRICS_PATH,
      timespan: "2017-04-14T02:20:00Z/2017-04-14T04:20:00Z",
      interval: "PT1M",
      metricnames: "BlobCapacity,BlobCount",
      aggregation: "Average,count",
      top: 3,
      orderby: "Average asc",
      filter: "BlobType eq '*'",
      resultType: "Metadata",
      metricnamespace: "Microsoft.Storage/storageAccounts/blobServices",
    });

    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.searchParams.get("timespan")).toBe("2017-04-14T02:20:00Z/2017-04-14T04:20:00Z");
    expect(url.searchParams.get("interval")).toBe("PT1M");
    expect(url.searchParams.get("metricnames")).toBe("BlobCapacity,BlobCount");
    expect(url.searchParams.get("aggregation")).toBe("Average,count");
    expect(url.searchParams.get("top")).toBe("3");
    expect(url.searchParams.get("orderby")).toBe("Average asc");
    expect(url.searchParams.get("$filter")).toBe("BlobType eq '*'");
    expect(url.searchParams.get("resultType")).toBe("Metadata");
    expect(url.searchParams.get("metricnamespace")).toBe("Microsoft.Storage/storageAccounts/blobServices");
  });

  test("listMetrics omits undefined query parameters", async () => {
    const mock = makeFetch([jsonResponse(METRICS_RESPONSE)]);
    const client = createClient({ fetch: mock.fetch });
    await client.listMetrics({ resourceUri: METRICS_PATH });

    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.searchParams.has("timespan")).toBe(false);
    expect(url.searchParams.has("$filter")).toBe(false);
    expect([...url.searchParams.keys()]).toEqual(["api-version"]);
  });

  test("listMetrics rejects an invalid resultType before issuing a request", async () => {
    const mock = makeFetch([jsonResponse(METRICS_RESPONSE)]);
    const client = createClient({ fetch: mock.fetch });
    const params = {
      resourceUri: METRICS_PATH,
      resultType: "Everything" as unknown as "Data",
    };

    await expect(client.listMetrics(params)).rejects.toThrow('resultType must be "Data" or "Metadata"');
    expect(mock.calls.length).toBe(0);
  });

  test("listMetrics rejects an empty resourceUri before issuing a request", async () => {
    const mock = makeFetch([jsonResponse(METRICS_RESPONSE)]);
    const client = createClient({ fetch: mock.fetch });

    await expect(client.listMetrics({ resourceUri: "" })).rejects.toThrow("resourceUri is required");
    expect(mock.calls.length).toBe(0);
  });

  test("retries a 429 response with Retry-After and then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse(ERROR_RESPONSE, 429, { "Retry-After": "0" }),
      jsonResponse(METRICS_RESPONSE),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.listMetrics({ resourceUri: METRICS_PATH });

    expect(result?.value.length).toBe(1);
    expect(mock.calls.length).toBe(2);
  });

  test("retries 503 twice before giving up and throws ApiError", async () => {
    const mock = makeFetch([
      jsonResponse(ERROR_RESPONSE, 503),
      jsonResponse(ERROR_RESPONSE, 503),
      jsonResponse(ERROR_RESPONSE, 503),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });

    await expect(client.listMetrics({ resourceUri: METRICS_PATH })).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError on a 400 without retrying", async () => {
    const mock = makeFetch([jsonResponse(ERROR_RESPONSE, 400)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.listMetrics({ resourceUri: METRICS_PATH })).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(1);
  });

  test("throws ApiError when a 200 response is malformed JSON", async () => {
    const mock = makeFetch([rawResponse("{not json")]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.listMetrics({ resourceUri: METRICS_PATH })).rejects.toBeInstanceOf(ApiError);
  });

  test("rejects a CRLF header injection", async () => {
    const mock = makeFetch([jsonResponse(METRICS_RESPONSE)]);
    const client = createClient({ fetch: mock.fetch, headers: { "x-test": "a\r\nb" } });

    await expect(client.listMetrics({ resourceUri: METRICS_PATH })).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
  });

  test("rejects a non-http base URL protocol", async () => {
    const mock = makeFetch([jsonResponse(METRICS_RESPONSE)]);
    const client = createClient({ fetch: mock.fetch, baseUrl: "file:///etc/passwd" });

    await expect(client.listMetrics({ resourceUri: METRICS_PATH })).rejects.toThrow("Unsupported protocol");
  });
});

describe("MCP tool handlers", () => {
  test("monitor_metrics_list handler validates input and calls the SDK", async () => {
    const mock = makeFetch([jsonResponse(METRICS_RESPONSE)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "monitor_metrics_list");
    expect(entry).toBeDefined();
    if (!entry) return;

    const parsed = entry.inputSchema.safeParse({ resourceUri: METRICS_PATH, top: 5 });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await entry.handler(parsed.data);
    expect(result).toEqual(METRICS_RESPONSE);
    expect(mock.calls.length).toBe(1);
    expect(new URL(mock.calls[0]?.url ?? "").searchParams.get("top")).toBe("5");
  });

  test("monitor_metrics_list handler rejects an unknown property", async () => {
    const mock = makeFetch([jsonResponse(METRICS_RESPONSE)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "monitor_metrics_list");
    expect(entry).toBeDefined();
    if (!entry) return;

    const parsed = entry.inputSchema.safeParse({ resourceUri: METRICS_PATH, unexpected: true });
    expect(parsed.success).toBe(false);
    await expect(entry.handler({ resourceUri: METRICS_PATH, unexpected: true })).rejects.toThrow();
    expect(mock.calls.length).toBe(0);
  });
});

describe("Zod schemas", () => {
  test("MetricsListInput requires the resourceUri", () => {
    expect(MetricsListInput.safeParse({}).success).toBe(false);
    expect(MetricsListInput.safeParse({ resourceUri: "" }).success).toBe(false);
    expect(MetricsListInput.safeParse({ resourceUri: METRICS_PATH }).success).toBe(true);
  });

  test("MetricsListInput rejects unknown properties and an invalid resultType", () => {
    expect(MetricsListInput.safeParse({ resourceUri: METRICS_PATH, unexpected: true }).success).toBe(false);
    expect(MetricsListInput.safeParse({ resourceUri: METRICS_PATH, resultType: "Everything" }).success).toBe(false);
    expect(MetricsListInput.safeParse({ resourceUri: METRICS_PATH, resultType: "Data" }).success).toBe(true);
  });
});
