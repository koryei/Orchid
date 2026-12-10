import { describe, expect, test } from "bun:test";
import {
  ActivityLogAlertsClient,
  ApiError,
  SDK_ENDPOINTS,
  createClient,
  type ActivityLogAlertResource,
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
const RESOURCE_GROUP = "Default-ActivityLogAlerts";
const ALERT_NAME = "SampleActivityLogAlert";
const ALERT_PATH = `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/microsoft.insights/activityLogAlerts`;

const sampleAlert: ActivityLogAlertResource = {
  id: `${ALERT_PATH}/${ALERT_NAME}`,
  location: "Global",
  name: ALERT_NAME,
  type: "Microsoft.Insights/ActivityLogAlerts",
  tags: {},
  properties: {
    scopes: [`subscriptions/${SUBSCRIPTION}`],
    condition: { allOf: [{ field: "Category", equals: "Administrative" }] },
    actions: {
      actionGroups: [
        {
          actionGroupId: `/subscriptions/${SUBSCRIPTION}/resourceGroups/ag/providers/microsoft.insights/actionGroups/Sample`,
          webhookProperties: { sampleWebhookProperty: "samplePropertyValue" },
        },
      ],
    },
    enabled: true,
    description: "Sample activity log alert description",
  },
};

const ALERT_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/microsoft.insights/activityLogAlerts/{activityLogAlertName}";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "GET /subscriptions/{subscriptionId}/providers/microsoft.insights/activityLogAlerts",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/microsoft.insights/activityLogAlerts",
      `DELETE ${ALERT_TEMPLATE}`,
      `GET ${ALERT_TEMPLATE}`,
      `PATCH ${ALERT_TEMPLATE}`,
      `PUT ${ALERT_TEMPLATE}`,
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("ActivityLogAlertsClient", () => {
  test("listBySubscriptionId targets the management host with api-version and decodes JSON", async () => {
    const payload = { value: [sampleAlert] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new ActivityLogAlertsClient({ fetch, token: "secret-token" });
    const result = await client.listBySubscriptionId(SUBSCRIPTION);
    expect(result).toEqual(payload);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(`/subscriptions/${SUBSCRIPTION}/providers/microsoft.insights/activityLogAlerts`);
    expect(url.searchParams.get("api-version")).toBe("2017-03-01-preview");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer secret-token");
  });

  test("listByResourceGroup scopes the path to the resource group", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch });
    await client.listByResourceGroup(SUBSCRIPTION, RESOURCE_GROUP);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(ALERT_PATH);
    expect(url.searchParams.get("api-version")).toBe("2017-03-01-preview");
  });

  test("get decodes a single alert resource", async () => {
    const { fetch, calls } = mockFetch(() => json(sampleAlert));
    const client = new ActivityLogAlertsClient({ fetch });
    const result = await client.get(SUBSCRIPTION, RESOURCE_GROUP, ALERT_NAME);
    expect(result).toEqual(sampleAlert);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${ALERT_PATH}/${ALERT_NAME}`);
  });

  test("createOrUpdate sends a JSON body and update sends a PATCH", async () => {
    const { fetch, calls } = mockFetch(() => json(sampleAlert));
    const client = createClient({ fetch });
    await client.createOrUpdate(SUBSCRIPTION, RESOURCE_GROUP, ALERT_NAME, sampleAlert);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(sampleAlert);

    await client.update(SUBSCRIPTION, RESOURCE_GROUP, ALERT_NAME, {
      location: "Global",
      tags: { key1: "value1" },
      properties: { enabled: false },
    });
    expect(calls[1]?.method).toBe("PATCH");
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual({
      location: "Global",
      tags: { key1: "value1" },
      properties: { enabled: false },
    });
  });

  test("delete resolves on 204 No Content", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new ActivityLogAlertsClient({ fetch });
    await expect(client.delete(SUBSCRIPTION, RESOURCE_GROUP, ALERT_NAME)).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("retries 429 honouring Retry-After, then surfaces ApiError when 503 persists", async () => {
    const flaky = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [sampleAlert] })
    );
    const client = new ActivityLogAlertsClient({ fetch: flaky.fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listBySubscriptionId(SUBSCRIPTION)).resolves.toEqual({ value: [sampleAlert] });
    expect(flaky.calls).toHaveLength(2);

    const down = mockFetch(() => json({ message: "down" }, 503));
    const failing = new ActivityLogAlertsClient({ fetch: down.fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await failing.get(SUBSCRIPTION, RESOURCE_GROUP, ALERT_NAME).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(down.calls).toHaveLength(2);
  });

  test("rejects path traversal, malformed JSON and cross-origin base URLs", async () => {
    const traversal = new ActivityLogAlertsClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(traversal.get("..", RESOURCE_GROUP, ALERT_NAME)).rejects.toThrow(
      "Path traversal segment rejected"
    );

    const malformed = new ActivityLogAlertsClient({
      fetch: mockFetch(() => new Response("{not-json")).fetch,
      maxRetries: 0,
    });
    await expect(malformed.listBySubscriptionId(SUBSCRIPTION)).rejects.toThrow("Malformed JSON response");

    expect(() => new ActivityLogAlertsClient({ baseUrl: "ftp://example.test" }).buildUrl("/providers")).toThrow(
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

  test("list_by_subscription_id handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ value: [sampleAlert] }));
    const tools = createMcpTools(new ActivityLogAlertsClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "activity_log_alerts_list_by_subscription_id");
    if (!tool) {
      throw new Error("activity_log_alerts_list_by_subscription_id tool missing");
    }
    const result = await tool.handler({ subscriptionId: SUBSCRIPTION });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify({ value: [sampleAlert] }));
  });

  test("get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "forbidden" }, 403));
    const server = createMcpServer(new ActivityLogAlertsClient({ fetch }));
    const invalid = await server.callTool("activity_log_alerts_get", {
      subscriptionId: "",
      resourceGroupName: RESOURCE_GROUP,
      activityLogAlertName: ALERT_NAME,
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("activity_log_alerts_get", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      activityLogAlertName: ALERT_NAME,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("create_or_update forwards the parsed body and unknown tools fail", async () => {
    const { fetch, calls } = mockFetch(() => json(sampleAlert));
    const server = createMcpServer(new ActivityLogAlertsClient({ fetch }));
    const result = await server.callTool("activity_log_alerts_create_or_update", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      activityLogAlertName: ALERT_NAME,
      body: sampleAlert,
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(sampleAlert);

    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(6);
  });

  test("delete tool returns a null payload after a 200 response", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const tools = createMcpTools(new ActivityLogAlertsClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "activity_log_alerts_delete");
    if (!tool) {
      throw new Error("activity_log_alerts_delete tool missing");
    }
    const result = await tool.handler({
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      activityLogAlertName: ALERT_NAME,
    });
    expect(result.content[0]?.text).toBe("null");
    expect(calls[0]?.method).toBe("DELETE");
  });
});
