import { describe, expect, test } from "bun:test";
import {
  ApiError,
  SDK_ENDPOINTS,
  SecurityAlertsClient,
  buildPath,
  createClient,
  sanitizePathParam,
} from "../src/client.js";
import {
  AlertsListInput,
  AlertsUpdateResourceGroupLevelAlertStateToDismissInput,
  MCP_TOOLS,
  createTools,
  findTool,
} from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
  body: string | undefined;
}

const SUB = "20ff7fc3-e762-44dd-bd96-b71116dcdc23";
const ALERT_NAME = "2518770965529163669_F144EE95-A3E5-42DA-A279-967D115809AA";

const ALERT = {
  id: `/subscriptions/${SUB}/resourceGroups/myRg1/providers/Microsoft.Security/locations/westeurope/alerts/${ALERT_NAME}`,
  name: ALERT_NAME,
  type: "Microsoft.Security/Locations/alerts",
  properties: {
    alertDisplayName: "Threat Intelligence Alert",
    alertName: "ThreatIntelligence",
    compromisedEntity: "vm1",
    confidenceScore: 0.8,
    reportedSeverity: "High",
    state: "Dismissed",
    vendorName: "Microsoft",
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
    calls.push({
      url: String(input),
      method: init?.method ?? "GET",
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    return queue.shift() ?? jsonResponse({ error: "unexpected call" }, 500);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

describe("endpoint manifest", () => {
  test("SDK_ENDPOINTS covers all 10 Security alerts operations", () => {
    expect(SDK_ENDPOINTS.length).toBe(10);
    const keys = new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    expect(keys.has("GET /subscriptions/{subscriptionId}/providers/Microsoft.Security/alerts")).toBe(true);
    expect(
      keys.has("GET /subscriptions/{subscriptionId}/providers/Microsoft.Security/locations/{ascLocation}/alerts")
    ).toBe(true);
    expect(
      keys.has(
        "GET /subscriptions/{subscriptionId}/providers/Microsoft.Security/locations/{ascLocation}/alerts/{alertName}"
      )
    ).toBe(true);
    expect(
      keys.has(
        "POST /subscriptions/{subscriptionId}/providers/Microsoft.Security/locations/{ascLocation}/alerts/{alertName}/dismiss"
      )
    ).toBe(true);
    expect(
      keys.has(
        "POST /subscriptions/{subscriptionId}/providers/Microsoft.Security/locations/{ascLocation}/alerts/{alertName}/reactivate"
      )
    ).toBe(true);
    expect(
      keys.has(
        "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/alerts"
      )
    ).toBe(true);
    expect(
      keys.has(
        "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/locations/{ascLocation}/alerts"
      )
    ).toBe(true);
    expect(
      keys.has(
        "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/locations/{ascLocation}/alerts/{alertName}"
      )
    ).toBe(true);
    expect(
      keys.has(
        "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/locations/{ascLocation}/alerts/{alertName}/dismiss"
      )
    ).toBe(true);
    expect(
      keys.has(
        "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/locations/{ascLocation}/alerts/{alertName}/reactivate"
      )
    ).toBe(true);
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
    expect(findTool("security_alerts_list")?.path).toBe(
      "/subscriptions/{subscriptionId}/providers/Microsoft.Security/alerts"
    );
    expect(findTool("missing_tool")).toBeUndefined();
  });
});

describe("path handling", () => {
  test("buildPath substitutes every template parameter", () => {
    expect(
      buildPath("/subscriptions/{subscriptionId}/providers/Microsoft.Security/alerts", { subscriptionId: SUB })
    ).toBe(`/subscriptions/${SUB}/providers/Microsoft.Security/alerts`);
    expect(
      buildPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/locations/{ascLocation}/alerts/{alertName}",
        { subscriptionId: SUB, resourceGroupName: "myRg1", ascLocation: "westeurope", alertName: ALERT_NAME }
      )
    ).toBe(
      `/subscriptions/${SUB}/resourceGroups/myRg1/providers/Microsoft.Security/locations/westeurope/alerts/${ALERT_NAME}`
    );
  });

  test("buildPath throws on a missing parameter", () => {
    expect(() => buildPath("/subscriptions/{subscriptionId}", {})).toThrow("Missing required path parameter");
  });

  test("sanitizePathParam blocks traversal, CRLF and percent-encoded dots", () => {
    expect(sanitizePathParam("westeurope")).toBe("westeurope");
    expect(() => sanitizePathParam("../../etc/passwd")).toThrow("Unsafe path parameter");
    expect(() => sanitizePathParam("a%2eb")).toThrow("Unsafe path parameter");
    expect(() => sanitizePathParam("a\r\nb")).toThrow("Unsafe path parameter");
    expect(() => sanitizePathParam("")).toThrow("Unsafe path parameter");
  });
});

describe("SecurityAlertsClient", () => {
  test("listAlerts calls the subscription alerts endpoint with api-version", async () => {
    const mock = makeFetch([jsonResponse({ value: [ALERT], nextLink: "next" })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.listAlerts({ subscriptionId: SUB });

    expect(result?.value?.[0]?.properties?.reportedSeverity).toBe("High");
    const call = mock.calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(`/subscriptions/${SUB}/providers/Microsoft.Security/alerts`);
    expect(url.searchParams.get("api-version")).toBe("2019-01-01");
  });

  test("listAlerts forwards $filter, $select and $expand", async () => {
    const mock = makeFetch([jsonResponse({ value: [] })]);
    const client = createClient({ fetch: mock.fetch });
    await client.listAlerts({
      subscriptionId: SUB,
      filter: "properties/state eq 'Active'",
      select: "properties/alertName",
      expand: "properties/entities",
    });

    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.searchParams.get("$filter")).toBe("properties/state eq 'Active'");
    expect(url.searchParams.get("$select")).toBe("properties/alertName");
    expect(url.searchParams.get("$expand")).toBe("properties/entities");
  });

  test("listSubscriptionAlertsByRegion includes the ascLocation path segment", async () => {
    const mock = makeFetch([jsonResponse({ value: [ALERT] })]);
    const client = createClient({ fetch: mock.fetch });
    await client.listSubscriptionAlertsByRegion({ subscriptionId: SUB, ascLocation: "westeurope" });

    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      `/subscriptions/${SUB}/providers/Microsoft.Security/locations/westeurope/alerts`
    );
  });

  test("getSubscriptionAlert returns the alert", async () => {
    const mock = makeFetch([jsonResponse(ALERT)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.getSubscriptionAlert({
      subscriptionId: SUB,
      ascLocation: "westeurope",
      alertName: ALERT_NAME,
    });

    expect(result?.name).toBe(ALERT_NAME);
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUB}/providers/Microsoft.Security/locations/westeurope/alerts/${ALERT_NAME}`
    );
  });

  test("dismissSubscriptionAlert issues a POST and accepts 204", async () => {
    const mock = makeFetch([emptyResponse(204)]);
    const client = createClient({ fetch: mock.fetch });
    await client.dismissSubscriptionAlert({
      subscriptionId: SUB,
      ascLocation: "westeurope",
      alertName: ALERT_NAME,
    });

    expect(mock.calls[0]?.method).toBe("POST");
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUB}/providers/Microsoft.Security/locations/westeurope/alerts/${ALERT_NAME}/dismiss`
    );
  });

  test("reactivateSubscriptionAlert issues a POST to the reactivate path", async () => {
    const mock = makeFetch([emptyResponse(204)]);
    const client = createClient({ fetch: mock.fetch });
    await client.reactivateSubscriptionAlert({
      subscriptionId: SUB,
      ascLocation: "westeurope",
      alertName: ALERT_NAME,
    });

    expect(mock.calls[0]?.method).toBe("POST");
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUB}/providers/Microsoft.Security/locations/westeurope/alerts/${ALERT_NAME}/reactivate`
    );
  });

  test("listAlertsByResourceGroup targets the resource group scope", async () => {
    const mock = makeFetch([jsonResponse({ value: [ALERT] })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.listAlertsByResourceGroup({ subscriptionId: SUB, resourceGroupName: "myRg1" });

    expect(result?.value?.length).toBe(1);
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUB}/resourceGroups/myRg1/providers/Microsoft.Security/alerts`
    );
  });

  test("listResourceGroupAlertsByRegion includes both resource group and location", async () => {
    const mock = makeFetch([jsonResponse({ value: [] })]);
    const client = createClient({ fetch: mock.fetch });
    await client.listResourceGroupAlertsByRegion({
      subscriptionId: SUB,
      resourceGroupName: "myRg1",
      ascLocation: "westeurope",
    });

    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUB}/resourceGroups/myRg1/providers/Microsoft.Security/locations/westeurope/alerts`
    );
  });

  test("getResourceGroupAlert returns the alert for the resource group scope", async () => {
    const mock = makeFetch([jsonResponse(ALERT)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.getResourceGroupAlert({
      subscriptionId: SUB,
      resourceGroupName: "myRg1",
      ascLocation: "westeurope",
      alertName: ALERT_NAME,
    });

    expect(result?.properties?.alertName).toBe("ThreatIntelligence");
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUB}/resourceGroups/myRg1/providers/Microsoft.Security/locations/westeurope/alerts/${ALERT_NAME}`
    );
  });

  test("dismissResourceGroupAlert and reactivateResourceGroupAlert post to their paths", async () => {
    const mock = makeFetch([emptyResponse(204), emptyResponse(204)]);
    const client = createClient({ fetch: mock.fetch });
    const scope = {
      subscriptionId: SUB,
      resourceGroupName: "myRg2",
      ascLocation: "westeurope",
      alertName: ALERT_NAME,
    };
    await client.dismissResourceGroupAlert(scope);
    await client.reactivateResourceGroupAlert(scope);

    const paths = mock.calls.map((call) => new URL(call.url).pathname);
    expect(paths).toEqual([
      `/subscriptions/${SUB}/resourceGroups/myRg2/providers/Microsoft.Security/locations/westeurope/alerts/${ALERT_NAME}/dismiss`,
      `/subscriptions/${SUB}/resourceGroups/myRg2/providers/Microsoft.Security/locations/westeurope/alerts/${ALERT_NAME}/reactivate`,
    ]);
  });

  test("retries a 429 response with Retry-After and then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "rate limited" }, 429, { "Retry-After": "0" }),
      jsonResponse({ value: [ALERT] }),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.listAlerts({ subscriptionId: SUB });

    expect(result?.value?.length).toBe(1);
    expect(mock.calls.length).toBe(2);
  });

  test("retries 503 twice before giving up and throws ApiError", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ error: "unavailable" }, 503),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });

    await expect(client.listAlerts({ subscriptionId: SUB })).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError on a 404 without retrying", async () => {
    const mock = makeFetch([jsonResponse({ error: { code: "NotFound" } }, 404)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(
      client.getSubscriptionAlert({ subscriptionId: SUB, ascLocation: "westeurope", alertName: ALERT_NAME })
    ).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(1);
  });

  test("throws ApiError when a 200 response is malformed JSON", async () => {
    const mock = makeFetch([rawResponse("{not json")]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.listAlerts({ subscriptionId: SUB })).rejects.toBeInstanceOf(ApiError);
  });

  test("rejects an empty subscription id before issuing a request", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch });

    await expect(client.listAlerts({ subscriptionId: "" })).rejects.toThrow("subscriptionId is required");
    expect(mock.calls.length).toBe(0);
  });

  test("rejects a CRLF header injection", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch, headers: { "x-test": "a\r\nb" } });

    await expect(client.listAlerts({ subscriptionId: SUB })).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
  });

  test("rejects a non-http base URL protocol", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch, baseUrl: "file:///etc/passwd" });

    await expect(client.listAlerts({ subscriptionId: SUB })).rejects.toThrow("Unsupported protocol");
  });

  test("honours a custom baseUrl and apiVersion", async () => {
    const mock = makeFetch([jsonResponse({ value: [] })]);
    const client = new SecurityAlertsClient({
      fetch: mock.fetch,
      baseUrl: "https://example.test",
      apiVersion: "2099-09-09",
    });
    await client.listAlerts({ subscriptionId: SUB });

    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.searchParams.get("api-version")).toBe("2099-09-09");
  });
});

describe("MCP tool handlers", () => {
  test("security_alerts_list handler validates input and calls the SDK", async () => {
    const mock = makeFetch([jsonResponse({ value: [ALERT] })]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "security_alerts_list");
    expect(entry).toBeDefined();
    if (!entry) return;

    const parsed = entry.inputSchema.safeParse({ subscriptionId: SUB, filter: "properties/state eq 'Active'" });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await entry.handler(parsed.data);
    expect(result).toBeDefined();
    expect(mock.calls.length).toBe(1);
    expect(new URL(mock.calls[0]?.url ?? "").searchParams.get("$filter")).toBe("properties/state eq 'Active'");
  });

  test("security_alerts_dismiss_subscription_level_alert handler posts a dismiss", async () => {
    const mock = makeFetch([emptyResponse(204)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "security_alerts_dismiss_subscription_level_alert");
    expect(entry).toBeDefined();
    if (!entry) return;

    const result = await entry.handler({ subscriptionId: SUB, ascLocation: "westeurope", alertName: ALERT_NAME });
    expect(result).toEqual({ dismissed: true });
    expect(mock.calls[0]?.method).toBe("POST");
    expect(new URL(mock.calls[0]?.url ?? "").pathname.endsWith("/dismiss")).toBe(true);
  });

  test("security_alerts_reactivate_resource_group_level_alert handler posts a reactivate", async () => {
    const mock = makeFetch([emptyResponse(204)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "security_alerts_reactivate_resource_group_level_alert");
    expect(entry).toBeDefined();
    if (!entry) return;

    const result = await entry.handler({
      subscriptionId: SUB,
      resourceGroupName: "myRg2",
      ascLocation: "westeurope",
      alertName: ALERT_NAME,
    });
    expect(result).toEqual({ reactivated: true });
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUB}/resourceGroups/myRg2/providers/Microsoft.Security/locations/westeurope/alerts/${ALERT_NAME}/reactivate`
    );
  });

  test("security_alerts_get_resource_group_level_alert handler returns the alert", async () => {
    const mock = makeFetch([jsonResponse(ALERT)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "security_alerts_get_resource_group_level_alert");
    expect(entry).toBeDefined();
    if (!entry) return;

    const result = await entry.handler({
      subscriptionId: SUB,
      resourceGroupName: "myRg1",
      ascLocation: "westeurope",
      alertName: ALERT_NAME,
    });
    expect(result).toEqual(ALERT);
  });

  test("security_alerts_list_by_resource_group handler rejects an invalid resource group", () => {
    const tools = createTools({ fetch: makeFetch([]).fetch });
    const entry = tools.find((tool) => tool.name === "security_alerts_list_by_resource_group");
    expect(entry).toBeDefined();
    if (!entry) return;

    expect(entry.inputSchema.safeParse({ subscriptionId: SUB, resourceGroupName: "bad/name" }).success).toBe(false);
    expect(entry.inputSchema.safeParse({ subscriptionId: SUB, resourceGroupName: "myRg1" }).success).toBe(true);
  });
});

describe("Zod schemas", () => {
  test("AlertsListInput rejects unknown properties", () => {
    expect(AlertsListInput.safeParse({ subscriptionId: SUB, unexpected: true }).success).toBe(false);
  });

  test("AlertsListInput rejects a non-GUID subscription id", () => {
    expect(AlertsListInput.safeParse({ subscriptionId: "not-a-guid" }).success).toBe(false);
    expect(AlertsListInput.safeParse({ subscriptionId: SUB }).success).toBe(true);
  });

  test("AlertsUpdateResourceGroupLevelAlertStateToDismissInput requires every path parameter", () => {
    expect(AlertsUpdateResourceGroupLevelAlertStateToDismissInput.safeParse({ subscriptionId: SUB }).success).toBe(
      false
    );
    expect(
      AlertsUpdateResourceGroupLevelAlertStateToDismissInput.safeParse({
        subscriptionId: SUB,
        resourceGroupName: "myRg1",
        ascLocation: "westeurope",
        alertName: ALERT_NAME,
      }).success
    ).toBe(true);
  });
});
