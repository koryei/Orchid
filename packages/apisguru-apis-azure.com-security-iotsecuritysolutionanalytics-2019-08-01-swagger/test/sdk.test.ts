import { describe, expect, test } from "bun:test";
import {
  ApiError,
  IoTSecurityAnalyticsClient,
  SDK_ENDPOINTS,
  buildPath,
  createClient,
  sanitizePathParam,
} from "../src/client.js";
import {
  AggregatedAlertsGetInput,
  AggregatedRecommendationsListInput,
  AnalyticsListInput,
  MCP_TOOLS,
  createTools,
  findTool,
} from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
}

const SUB = "20ff7fc3-e762-44dd-bd96-b71116dcdc23";
const SCOPE = { subscriptionId: SUB, resourceGroupName: "MyGroup", solutionName: "default" };

const ANALYTICS = {
  id: `/subscriptions/${SUB}/resourceGroups/MyGroup/providers/Microsoft.Security/IoTSecuritySolutions/Locations/eastus/default`,
  name: "default",
  type: "Microsoft.Security/IoTSecuritySolutionAnalyticsModel",
  properties: {
    metrics: { high: 5, low: 102, medium: 200 },
    unhealthyDeviceCount: 1200,
    topAlertedDevices: [{ alertsCount: 200, deviceId: "id1" }],
    mostPrevalentDeviceAlerts: [{ alertDisplayName: "Successful Bruteforce", alertsCount: 150 }],
    mostPrevalentDeviceRecommendations: [{ devicesCount: 200, recommendationDisplayName: "Install agent" }],
    devicesMetrics: [{ date: "2019-02-01T00:00:00Z", devicesMetrics: { high: 3, low: 70, medium: 15 } }],
  },
};

const AGG_ALERT = {
  id: `/subscriptions/${SUB}/resourceGroups/MyGroup/providers/Microsoft.Security/IoTSecuritySolutions/Locations/eastus/default/IoT_Bruteforce_Fail/2019-02-02`,
  name: "IoT_Bruteforce_Fail/2019-02-02",
  type: "Microsoft.Security/IoTSecurityAggregatedAlert",
  properties: {
    actionTaken: "Detected",
    aggregatedDateUtc: "2019-02-02",
    alertDisplayName: "Failed Bruteforce",
    alertType: "IoT_Bruteforce_Fail",
    count: 50,
    reportedSeverity: "Low",
    vendorName: "Microsoft",
  },
};

const AGG_REC = {
  id: `/subscriptions/${SUB}/resourceGroups/MyGroup/providers/Microsoft.Security/IoTSecuritySolutions/Locations/eastus/default/OpenPortsOnDevice`,
  name: "OpenPortsOnDevice",
  type: "Microsoft.Security/IoTSecurityAggregatedRecommendation",
  properties: {
    detectedBy: "Microsoft",
    healthyDevices: 10000,
    recommendationDisplayName: "Permissive firewall policy in one of the chains was found",
    recommendationName: "OpenPortsOnDevice",
    reportedSeverity: "Low",
    unhealthyDeviceCount: 200,
  },
};

function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function emptyResponse(status: number): Response {
  return new Response(null, { status });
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
  test("SDK_ENDPOINTS covers all 7 IoT Security analytics operations", () => {
    expect(SDK_ENDPOINTS.length).toBe(7);
    const keys = new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    const base =
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/iotSecuritySolutions/{solutionName}/analyticsModels";
    expect(keys.has(`GET ${base}`)).toBe(true);
    expect(keys.has(`GET ${base}/default`)).toBe(true);
    expect(keys.has(`GET ${base}/default/aggregatedAlerts`)).toBe(true);
    expect(keys.has(`GET ${base}/default/aggregatedAlerts/{aggregatedAlertName}`)).toBe(true);
    expect(keys.has(`POST ${base}/default/aggregatedAlerts/{aggregatedAlertName}/dismiss`)).toBe(true);
    expect(keys.has(`GET ${base}/default/aggregatedRecommendations`)).toBe(true);
    expect(keys.has(`GET ${base}/default/aggregatedRecommendations/{aggregatedRecommendationName}`)).toBe(true);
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
    expect(findTool("iot_security_analytics_list")?.method).toBe("GET");
    expect(findTool("missing_tool")).toBeUndefined();
  });
});

describe("path handling", () => {
  test("buildPath substitutes every template parameter", () => {
    expect(buildPath("/subscriptions/{subscriptionId}/resourceGroups/{rg}", { subscriptionId: "s", rg: "g" })).toBe(
      "/subscriptions/s/resourceGroups/g"
    );
  });

  test("buildPath throws on a missing parameter", () => {
    expect(() => buildPath("/subscriptions/{subscriptionId}", {})).toThrow("Missing required path parameter");
  });

  test("sanitizePathParam blocks traversal and CRLF injection", () => {
    expect(sanitizePathParam("IoT_Bruteforce_Fail/2019-02-02")).toBe("IoT_Bruteforce_Fail/2019-02-02");
    expect(() => sanitizePathParam("../../etc/passwd")).toThrow("Unsafe path parameter");
    expect(() => sanitizePathParam("a%2eb")).toThrow("Unsafe path parameter");
    expect(() => sanitizePathParam("a\r\nb")).toThrow("Unsafe path parameter");
    expect(() => sanitizePathParam("")).toThrow("Unsafe path parameter");
  });
});

describe("IoTSecurityAnalyticsClient", () => {
  test("listAnalyticsModels calls the collection endpoint with api-version", async () => {
    const mock = makeFetch([jsonResponse({ value: [ANALYTICS] })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.listAnalyticsModels(SCOPE);

    expect(result.value[0]?.properties?.metrics?.high).toBe(5);
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(mock.calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(
      `/subscriptions/${SUB}/resourceGroups/MyGroup/providers/Microsoft.Security/iotSecuritySolutions/default/analyticsModels`
    );
    expect(url.searchParams.get("api-version")).toBe("2019-08-01");
  });

  test("getAnalyticsModel appends the default analytics model segment", async () => {
    const mock = makeFetch([jsonResponse(ANALYTICS)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.getAnalyticsModel(SCOPE);

    expect(result.properties?.unhealthyDeviceCount).toBe(1200);
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toEndWith("/analyticsModels/default");
  });

  test("listAggregatedAlerts forwards $top", async () => {
    const mock = makeFetch([jsonResponse({ value: [AGG_ALERT] })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.listAggregatedAlerts({ ...SCOPE, top: 5 });

    expect(result.value[0]?.properties?.alertType).toBe("IoT_Bruteforce_Fail");
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toEndWith("/analyticsModels/default/aggregatedAlerts");
    expect(url.searchParams.get("$top")).toBe("5");
  });

  test("getAggregatedAlert resolves the aggregated alert name", async () => {
    const mock = makeFetch([jsonResponse(AGG_ALERT)]);
    const client = new IoTSecurityAnalyticsClient({ fetch: mock.fetch, baseUrl: "https://example.test" });
    const result = await client.getAggregatedAlert({ ...SCOPE, aggregatedAlertName: "IoT_Bruteforce_Fail/2019-02-02" });

    expect(result.properties?.count).toBe(50);
    expect(mock.calls[0]?.url).toContain("https://example.test/subscriptions/");
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toEndWith(
      "/aggregatedAlerts/IoT_Bruteforce_Fail/2019-02-02"
    );
  });

  test("dismissAggregatedAlert issues a POST and accepts 200", async () => {
    const mock = makeFetch([emptyResponse(200)]);
    const client = createClient({ fetch: mock.fetch });
    await client.dismissAggregatedAlert({ ...SCOPE, aggregatedAlertName: "IoT_Bruteforce_Fail/2019-02-02" });

    expect(mock.calls[0]?.method).toBe("POST");
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toEndWith(
      "/aggregatedAlerts/IoT_Bruteforce_Fail/2019-02-02/dismiss"
    );
  });

  test("listAggregatedRecommendations returns the recommendation list", async () => {
    const mock = makeFetch([jsonResponse({ value: [AGG_REC], nextLink: "next" })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.listAggregatedRecommendations({ ...SCOPE, top: 10 });

    expect(result.nextLink).toBe("next");
    expect(result.value[0]?.properties?.recommendationName).toBe("OpenPortsOnDevice");
    expect(new URL(mock.calls[0]?.url ?? "").searchParams.get("$top")).toBe("10");
  });

  test("getAggregatedRecommendation resolves the recommendation name", async () => {
    const mock = makeFetch([jsonResponse(AGG_REC)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.getAggregatedRecommendation({
      ...SCOPE,
      aggregatedRecommendationName: "OpenPortsOnDevice",
    });

    expect(result.properties?.healthyDevices).toBe(10000);
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toEndWith(
      "/aggregatedRecommendations/OpenPortsOnDevice"
    );
  });

  test("retries a 429 response with Retry-After and then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "rate limited" }, 429, { "Retry-After": "0" }),
      jsonResponse({ value: [AGG_ALERT] }),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.listAggregatedAlerts(SCOPE);

    expect(result.value.length).toBe(1);
    expect(mock.calls.length).toBe(2);
  });

  test("retries 503 twice before giving up and throws ApiError", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ error: "unavailable" }, 503),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });

    await expect(client.getAnalyticsModel(SCOPE)).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError on a 404 without retrying", async () => {
    const mock = makeFetch([jsonResponse({ error: { code: "NotFound" } }, 404)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.listAnalyticsModels(SCOPE)).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(1);
  });

  test("throws ApiError when a 200 response is malformed JSON", async () => {
    const mock = makeFetch([rawResponse("{not json")]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.getAnalyticsModel(SCOPE)).rejects.toBeInstanceOf(ApiError);
  });

  test("rejects a missing solution name before issuing a request", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch });

    await expect(
      client.listAnalyticsModels({ subscriptionId: SUB, resourceGroupName: "MyGroup", solutionName: "" })
    ).rejects.toThrow("solutionName is required");
    expect(mock.calls.length).toBe(0);
  });

  test("rejects a CRLF header injection", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch, headers: { "x-test": "a\r\nb" } });

    await expect(client.getAnalyticsModel(SCOPE)).rejects.toThrow("Invalid CRLF sequence in header value");
  });

  test("rejects a non-http base URL protocol", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch, baseUrl: "file:///etc/passwd" });

    await expect(client.getAnalyticsModel(SCOPE)).rejects.toThrow("Unsupported protocol");
  });
});

describe("MCP tool handlers", () => {
  test("iot_security_analytics_list handler validates input and calls the SDK", async () => {
    const mock = makeFetch([jsonResponse({ value: [ANALYTICS] })]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "iot_security_analytics_list");
    expect(entry).toBeDefined();
    if (!entry) return;

    const parsed = entry.inputSchema.safeParse(SCOPE);
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await entry.handler(parsed.data);
    expect(result).toBeDefined();
    expect(mock.calls.length).toBe(1);
  });

  test("iot_security_aggregated_alerts_list handler forwards $top", async () => {
    const mock = makeFetch([jsonResponse({ value: [AGG_ALERT] })]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "iot_security_aggregated_alerts_list");
    expect(entry).toBeDefined();
    if (!entry) return;

    const parsed = entry.inputSchema.safeParse({ ...SCOPE, top: 3 });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    await entry.handler(parsed.data);
    expect(new URL(mock.calls[0]?.url ?? "").searchParams.get("$top")).toBe("3");
  });

  test("iot_security_aggregated_alerts_dismiss handler reports the dismissal", async () => {
    const mock = makeFetch([emptyResponse(200)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "iot_security_aggregated_alerts_dismiss");
    expect(entry).toBeDefined();
    if (!entry) return;

    const result = await entry.handler({ ...SCOPE, aggregatedAlertName: "IoT_Bruteforce_Fail/2019-02-02" });
    expect(result).toEqual({ dismissed: true });
    expect(mock.calls[0]?.method).toBe("POST");
  });

  test("iot_security_aggregated_alerts_get handler returns the aggregated alert", async () => {
    const mock = makeFetch([jsonResponse(AGG_ALERT)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "iot_security_aggregated_alerts_get");
    expect(entry).toBeDefined();
    if (!entry) return;

    const result = await entry.handler({ ...SCOPE, aggregatedAlertName: "IoT_Bruteforce_Fail/2019-02-02" });
    expect(result).toEqual(AGG_ALERT);
  });

  test("iot_security_analytics_get handler returns the analytics model", async () => {
    const mock = makeFetch([jsonResponse(ANALYTICS)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "iot_security_analytics_get");
    expect(entry).toBeDefined();
    if (!entry) return;

    const result = await entry.handler(SCOPE);
    expect(result).toEqual(ANALYTICS);
  });

  test("iot_security_aggregated_recommendations_list handler returns recommendations", async () => {
    const mock = makeFetch([jsonResponse({ value: [AGG_REC] })]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "iot_security_aggregated_recommendations_list");
    expect(entry).toBeDefined();
    if (!entry) return;

    const result = await entry.handler(SCOPE);
    expect(result).toEqual({ value: [AGG_REC] });
  });

  test("iot_security_aggregated_recommendations_get handler returns one recommendation", async () => {
    const mock = makeFetch([jsonResponse(AGG_REC)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "iot_security_aggregated_recommendations_get");
    expect(entry).toBeDefined();
    if (!entry) return;

    const result = await entry.handler({ ...SCOPE, aggregatedRecommendationName: "OpenPortsOnDevice" });
    expect(result).toEqual(AGG_REC);
  });
});

describe("Zod schemas", () => {
  test("AnalyticsListInput rejects unknown properties", () => {
    expect(AnalyticsListInput.safeParse({ ...SCOPE, unexpected: true }).success).toBe(false);
  });

  test("AnalyticsListInput rejects a non-GUID subscription id", () => {
    expect(AnalyticsListInput.safeParse({ ...SCOPE, subscriptionId: "not-a-guid" }).success).toBe(false);
  });

  test("AggregatedAlertsGetInput requires the aggregated alert name", () => {
    expect(AggregatedAlertsGetInput.safeParse(SCOPE).success).toBe(false);
    expect(AggregatedAlertsGetInput.safeParse({ ...SCOPE, aggregatedAlertName: "a" }).success).toBe(true);
  });

  test("AggregatedRecommendationsListInput rejects a negative $top", () => {
    expect(AggregatedRecommendationsListInput.safeParse({ ...SCOPE, top: -1 }).success).toBe(false);
    expect(AggregatedRecommendationsListInput.safeParse({ ...SCOPE, top: 1 }).success).toBe(true);
  });
});
