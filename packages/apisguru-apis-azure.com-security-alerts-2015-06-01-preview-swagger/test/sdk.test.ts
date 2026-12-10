import { describe, expect, test } from "bun:test";
import {
  ApiError,
  SDK_ENDPOINTS,
  SecurityAlertsClient,
  createClient,
  type AlertList,
  type FetchLike,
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

const SUBSCRIPTION = "11111111-2222-3333-4444-555555555555";
const RESOURCE_GROUP = "myRg1";
const LOCATION = "westeurope";
const ALERT_NAME = "2518770965529163669_F144EE95-A3E5-42DA-A279-967D115809AA";

const ALERT_LIST: AlertList = {
  value: [
    {
      id: `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Security/locations/${LOCATION}/alerts/${ALERT_NAME}`,
      name: ALERT_NAME,
      type: "Microsoft.Security/Locations/alerts",
      properties: { alertDisplayName: "Threat Intelligence Alert", reportedSeverity: "High" },
    },
  ],
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      `GET /subscriptions/{subscriptionId}/providers/Microsoft.Security/alerts`,
      `GET /subscriptions/{subscriptionId}/providers/Microsoft.Security/locations/{ascLocation}/alerts`,
      `GET /subscriptions/{subscriptionId}/providers/Microsoft.Security/locations/{ascLocation}/alerts/{alertName}`,
      `POST /subscriptions/{subscriptionId}/providers/Microsoft.Security/locations/{ascLocation}/alerts/{alertName}/dismiss`,
      `POST /subscriptions/{subscriptionId}/providers/Microsoft.Security/locations/{ascLocation}/alerts/{alertName}/reactivate`,
      `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/alerts`,
      `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/locations/{ascLocation}/alerts`,
      `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/locations/{ascLocation}/alerts/{alertName}`,
      `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/locations/{ascLocation}/alerts/{alertName}/dismiss`,
      `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/locations/{ascLocation}/alerts/{alertName}/reactivate`,
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("SecurityAlertsClient", () => {
  test("listAlerts targets the management host with api-version and decodes JSON", async () => {
    const { fetch, calls } = mockFetch(() => json(ALERT_LIST));
    const client = new SecurityAlertsClient({ fetch, token: "secret-token" });
    const result = await client.listAlerts(SUBSCRIPTION);
    expect(result).toEqual(ALERT_LIST);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(`/subscriptions/${SUBSCRIPTION}/providers/Microsoft.Security/alerts`);
    expect(url.searchParams.get("api-version")).toBe("2015-06-01-preview");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer secret-token");
  });

  test("listAlerts forwards $filter, $select and $expand query options", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch });
    await client.listAlerts(SUBSCRIPTION, { filter: "state eq 'Active'", select: "name", expand: "entities" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("$filter")).toBe("state eq 'Active'");
    expect(url.searchParams.get("$select")).toBe("name");
    expect(url.searchParams.get("$expand")).toBe("entities");
    expect(url.searchParams.get("api-version")).toBe("2015-06-01-preview");
  });

  test("location-scoped operations fill both path templates", async () => {
    const { fetch, calls } = mockFetch(() => json(ALERT_LIST));
    const client = new SecurityAlertsClient({ fetch });
    await client.listSubscriptionLevelAlertsByRegion(SUBSCRIPTION, LOCATION);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/providers/Microsoft.Security/locations/${LOCATION}/alerts`
    );

    const alert = { name: ALERT_NAME, properties: { state: "Active" } };
    const single = mockFetch(() => json(alert));
    const reader = new SecurityAlertsClient({ fetch: single.fetch });
    await expect(reader.getSubscriptionLevelAlert(SUBSCRIPTION, LOCATION, ALERT_NAME)).resolves.toEqual(alert);
    expect(new URL(single.calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/providers/Microsoft.Security/locations/${LOCATION}/alerts/${ALERT_NAME}`
    );
  });

  test("dismiss and reactivate POST to the alert state endpoints and resolve on 204", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new SecurityAlertsClient({ fetch });
    await expect(client.dismissSubscriptionLevelAlert(SUBSCRIPTION, LOCATION, ALERT_NAME)).resolves.toBeUndefined();
    await expect(client.reactivateSubscriptionLevelAlert(SUBSCRIPTION, LOCATION, ALERT_NAME)).resolves.toBeUndefined();
    await expect(
      client.dismissResourceGroupLevelAlert(SUBSCRIPTION, RESOURCE_GROUP, LOCATION, ALERT_NAME)
    ).resolves.toBeUndefined();
    await expect(
      client.reactivateResourceGroupLevelAlert(SUBSCRIPTION, RESOURCE_GROUP, LOCATION, ALERT_NAME)
    ).resolves.toBeUndefined();

    expect(calls.map((call) => call.method)).toEqual(["POST", "POST", "POST", "POST"]);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/providers/Microsoft.Security/locations/${LOCATION}/alerts/${ALERT_NAME}/dismiss`
    );
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/providers/Microsoft.Security/locations/${LOCATION}/alerts/${ALERT_NAME}/reactivate`
    );
    expect(new URL(calls[2]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Security/locations/${LOCATION}/alerts/${ALERT_NAME}/dismiss`
    );
    expect(new URL(calls[3]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Security/locations/${LOCATION}/alerts/${ALERT_NAME}/reactivate`
    );
  });

  test("resource group operations build the full nested path", async () => {
    const { fetch, calls } = mockFetch(() => json(ALERT_LIST));
    const client = new SecurityAlertsClient({ fetch });
    await client.listAlertsByResourceGroup(SUBSCRIPTION, RESOURCE_GROUP, { filter: "x eq 1" });
    await client.listResourceGroupLevelAlertsByRegion(SUBSCRIPTION, RESOURCE_GROUP, LOCATION);
    await client.getResourceGroupLevelAlert(SUBSCRIPTION, RESOURCE_GROUP, LOCATION, ALERT_NAME);

    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Security/alerts`
    );
    expect(new URL(calls[0]?.url ?? "").searchParams.get("$filter")).toBe("x eq 1");
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Security/locations/${LOCATION}/alerts`
    );
    expect(new URL(calls[2]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Security/locations/${LOCATION}/alerts/${ALERT_NAME}`
    );
  });

  test("retries 429 honouring Retry-After, then surfaces ApiError when 503 persists", async () => {
    const flaky = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(ALERT_LIST)
    );
    const client = new SecurityAlertsClient({ fetch: flaky.fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listAlerts(SUBSCRIPTION)).resolves.toEqual(ALERT_LIST);
    expect(flaky.calls).toHaveLength(2);

    const down = mockFetch(() => json({ error: { code: "Unavailable" } }, 503));
    const failing = new SecurityAlertsClient({ fetch: down.fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await failing.listAlerts(SUBSCRIPTION).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: "Unavailable" } });
    }
    expect(down.calls).toHaveLength(2);
  });

  test("rejects path traversal, malformed JSON and cross-origin base URLs", async () => {
    const traversal = new SecurityAlertsClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(traversal.getSubscriptionLevelAlert(SUBSCRIPTION, "..", ALERT_NAME)).rejects.toThrow(
      "Path traversal segment rejected"
    );

    const malformed = new SecurityAlertsClient({
      fetch: mockFetch(() => new Response("{not-json")).fetch,
      maxRetries: 0,
    });
    await expect(malformed.listAlerts(SUBSCRIPTION)).rejects.toThrow("Malformed JSON response");

    expect(() => new SecurityAlertsClient({ baseUrl: "ftp://example.test" }).buildUrl("/providers")).toThrow(
      "Unsupported protocol"
    );
  });
});

describe("MCP server", () => {
  test("exposes one strict Zod tool per OpenAPI operation", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("alerts_list handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(ALERT_LIST));
    const tools = createMcpTools(new SecurityAlertsClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "alerts_list");
    if (!tool) {
      throw new Error("alerts_list tool missing");
    }
    const result = await tool.handler({ subscriptionId: SUBSCRIPTION });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(ALERT_LIST));
  });

  test("alert reads validate input and report HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "Forbidden" } }, 403));
    const server = createMcpServer(new SecurityAlertsClient({ fetch }));

    const invalid = await server.callTool("alerts_get_subscription_level_alert", {
      subscriptionId: "not-a-guid",
      ascLocation: LOCATION,
      alertName: ALERT_NAME,
    });
    expect(invalid.isError).toBe(true);

    const failure = await server.callTool("alerts_get_subscription_level_alert", {
      subscriptionId: SUBSCRIPTION,
      ascLocation: LOCATION,
      alertName: ALERT_NAME,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("dismiss tool posts to the right endpoint and unknown tools fail", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const server = createMcpServer(new SecurityAlertsClient({ fetch }));
    const result = await server.callTool("alerts_dismiss_resource_group_level_alert", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      ascLocation: LOCATION,
      alertName: ALERT_NAME,
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Security/locations/${LOCATION}/alerts/${ALERT_NAME}/dismiss`
    );

    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(10);
  });
});
