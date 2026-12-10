import { describe, expect, test } from "bun:test";
import {
  AlertsManagementClient,
  ApiError,
  SDK_ENDPOINTS,
  createClient,
  type Alert,
  type FetchLike,
  type SmartGroup,
} from "../src/client";
import { MCP_TOOLS, createMcpServer } from "../src/mcp";

const SUB_ID = "0f0f0f0f-1111-2222-3333-444444444444";
const RG = "alertscorrelationrg";
const ALERT_ID = "66114d64-d9d9-478b-95c9-b789d6502100";
const SMART_GROUP_ID = "a808445e-bb38-4751-85c2-1b109ccc1059";
const ACTION_RULE = "DailySuppression";

interface Recorded {
  url: URL;
  method: string;
  headers: Headers;
  body: string | null;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({
      url,
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : null,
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

const TEMPLATE_SUB_BASE = "/subscriptions/{subscriptionId}/providers/Microsoft.AlertsManagement";
const SUB_BASE = `/subscriptions/${SUB_ID}/providers/Microsoft.AlertsManagement`;
const RG_BASE = `/subscriptions/${SUB_ID}/resourceGroups/${RG}/providers/Microsoft.AlertsManagement`;

const ALERT: Alert = {
  id: `${SUB_BASE}/alerts/${ALERT_ID}`,
  name: "cpu alert",
  type: "Microsoft.AlertsManagement/alerts",
  properties: {
    essentials: {
      alertState: "New",
      monitorCondition: "Fired",
      monitorService: "Application Insights",
      severity: "Sev3",
      targetResourceGroup: RG,
    },
  },
};

const SMART_GROUP: SmartGroup = {
  id: `${SUB_BASE}/smartGroups/${SMART_GROUP_ID}`,
  name: "cpu alert",
  type: "Microsoft.AlertsManagement/smartGroups",
  properties: { alertsCount: 1942, severity: "Sev3", smartGroupState: "New" },
};

const ACTION_RULE_RESOURCE = {
  id: `${RG_BASE}/actionRules/${ACTION_RULE}`,
  location: "Global",
  name: ACTION_RULE,
  properties: { status: "Enabled", type: "Suppression" },
  tags: {},
  type: "Microsoft.AlertsManagement/actionRules",
};

describe("SDK endpoint manifest", () => {
  test("declares every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS).toHaveLength(17);
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(new Set(keys).size).toBe(keys.length);
    expect(keys).toContain(`GET ${TEMPLATE_SUB_BASE}/alerts/{alertId}`);
    expect(keys).toContain(`POST ${TEMPLATE_SUB_BASE}/alerts/{alertId}/changestate`);
    expect(keys).toContain(
      `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.AlertsManagement/actionRules/{actionRuleName}`
    );
  });
});

describe("AlertsManagementClient", () => {
  test("alertsGetAll forwards filters and injects api-version plus auth headers", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [ALERT] }));
    const client = new AlertsManagementClient({ fetch, accessToken: "token-123" });
    const result = await client.alertsGetAll(SUB_ID, { severity: "Sev3", timeRange: "1d" });
    expect(result.value).toHaveLength(1);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url.origin).toBe("https://management.azure.com");
    expect(calls[0]?.url.pathname).toBe(`${SUB_BASE}/alerts`);
    expect(calls[0]?.url.searchParams.get("api-version")).toBe("2019-05-05-preview");
    expect(calls[0]?.url.searchParams.get("severity")).toBe("Sev3");
    expect(calls[0]?.url.searchParams.get("timeRange")).toBe("1d");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
  });

  test("alertsGetById and alertsChangeState hit the templated alert routes", async () => {
    const { fetch, calls } = mockFetch(() => json(ALERT));
    const client = createClient({ fetch });
    await client.alertsGetById({ subscriptionId: SUB_ID, alertId: ALERT_ID });
    await client.alertsChangeState({ subscriptionId: SUB_ID, alertId: ALERT_ID }, "Acknowledged");
    expect(calls[0]?.url.pathname).toBe(`${SUB_BASE}/alerts/${ALERT_ID}`);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[1]?.url.pathname).toBe(`${SUB_BASE}/alerts/${ALERT_ID}/changestate`);
    expect(calls[1]?.method).toBe("POST");
    expect(calls[1]?.url.searchParams.get("newState")).toBe("Acknowledged");
  });

  test("smart group routes resolve and a 204 delete returns undefined", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call < 3 ? json(SMART_GROUP) : new Response(null, { status: 204 })
    );
    const client = new AlertsManagementClient({ fetch });
    const group = await client.smartGroupsGetById({ subscriptionId: SUB_ID, smartGroupId: SMART_GROUP_ID });
    expect(group.properties?.alertsCount).toBe(1942);
    await client.smartGroupsChangeState({ subscriptionId: SUB_ID, smartGroupId: SMART_GROUP_ID }, "Closed");
    const deleted = await client.actionRulesDelete({
      subscriptionId: SUB_ID,
      resourceGroupName: RG,
      actionRuleName: ACTION_RULE,
    });
    expect(deleted).toBeUndefined();
    expect(calls[1]?.url.pathname).toBe(`${SUB_BASE}/smartGroups/${SMART_GROUP_ID}/changeState`);
    expect(calls[2]?.method).toBe("DELETE");
  });

  test("action rule mutation routes send JSON bodies with the right verbs", async () => {
    const { fetch, calls } = mockFetch(() => json(ACTION_RULE_RESOURCE));
    const client = new AlertsManagementClient({ fetch });
    const params = { subscriptionId: SUB_ID, resourceGroupName: RG, actionRuleName: ACTION_RULE };
    await client.actionRulesUpdate(params, { properties: { status: "Disabled" } });
    await client.actionRulesCreateUpdate(params, { location: "Global", properties: { type: "Suppression" } });
    expect(calls.map((call) => call.method)).toEqual(["PATCH", "PUT"]);
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ properties: { status: "Disabled" } });
    expect(JSON.parse(calls[1]?.body ?? "{}").location).toBe("Global");
  });

  test("metadata and operations endpoints require no subscription scope", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ properties: { metadataIdentifier: "MonitorServiceList", data: [{ name: "Platform" }] } })
        : json({ value: [{ name: "Microsoft.AlertsManagement/alerts/read" }] })
    );
    const client = new AlertsManagementClient({ fetch });
    const meta = await client.alertsMetaData("MonitorServiceList");
    expect(meta.properties?.data).toHaveLength(1);
    const operations = await client.operationsList();
    expect(operations.value).toHaveLength(1);
    expect(calls[0]?.url.pathname).toBe("/providers/Microsoft.AlertsManagement/alertsMetaData");
    expect(calls[0]?.url.searchParams.get("identifier")).toBe("MonitorServiceList");
    expect(calls[1]?.url.pathname).toBe("/providers/Microsoft.AlertsManagement/operations");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ code: "429" }, 429, { "Retry-After": "0" }) : json(ALERT)
    );
    const client = new AlertsManagementClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.alertsGetById({ subscriptionId: SUB_ID, alertId: ALERT_ID })).resolves.toEqual(ALERT);
    expect(calls).toHaveLength(2);
  });

  test("surfaces ApiError once retries on 503 are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "ServiceUnavailable" }, 503));
    const client = new AlertsManagementClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.operationsList().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "ServiceUnavailable" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 404 client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "NotFound" } }, 404));
    const client = new AlertsManagementClient({ fetch, maxRetries: 3 });
    await expect(
      client.smartGroupsGetById({ subscriptionId: SUB_ID, smartGroupId: SMART_GROUP_ID })
    ).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new AlertsManagementClient({ fetch, maxRetries: 0 });
    await expect(client.operationsList()).rejects.toThrow("Malformed JSON response");
  });

  test("blocks path traversal and SSRF-prone base URLs", () => {
    const client = new AlertsManagementClient();
    expect(() =>
      client.buildUrl("/subscriptions/{subscriptionId}/providers/Microsoft.AlertsManagement", {
        subscriptionId: "../other",
      })
    ).toThrow("Unsafe path parameter");
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}", {})).toThrow("Missing required path parameter");
    expect(() => new AlertsManagementClient({ baseUrl: "ftp://example.test" }).buildUrl("/x")).toThrow(
      "Unsupported protocol"
    );
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new AlertsManagementClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.operationsList({ signal: controller.signal })).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with a strict Zod schema and handler", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    expect(new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`))).toEqual(
      new Set(SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`))
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("alerts_get_all handler executes the SDK call and returns text content", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [ALERT] }));
    const server = createMcpServer(new AlertsManagementClient({ fetch }));
    const result = await server.callTool("alerts_get_all", { subscriptionId: SUB_ID, severity: "Sev3" });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}").value).toHaveLength(1);
    expect(calls[0]?.url.searchParams.get("severity")).toBe("Sev3");
  });

  test("rejects invalid input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "NotFound" } }, 404));
    const server = createMcpServer(new AlertsManagementClient({ fetch }));
    const invalid = await server.callTool("alerts_get_by_id", { subscriptionId: SUB_ID });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("alerts_get_by_id", { subscriptionId: SUB_ID, alertId: ALERT_ID });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("action rule tools round-trip through the SDK with bodies intact", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "DELETE" ? json(true) : json(ACTION_RULE_RESOURCE)
    );
    const server = createMcpServer(new AlertsManagementClient({ fetch }));
    const params = { subscriptionId: SUB_ID, resourceGroupName: RG, actionRuleName: ACTION_RULE };
    const patched = await server.callTool("action_rules_update", {
      ...params,
      body: { properties: { status: "Disabled" } },
    });
    expect(patched.isError).toBeUndefined();
    const created = await server.callTool("action_rules_create_update", {
      ...params,
      body: { location: "Global", properties: { type: "Suppression" } },
    });
    expect(JSON.parse(created.content[0]?.text ?? "{}").name).toBe(ACTION_RULE);
    const deleted = await server.callTool("action_rules_delete", params);
    expect(JSON.parse(deleted.content[0]?.text ?? "null")).toBe(true);
    expect(calls.map((call) => call.method)).toEqual(["PATCH", "PUT", "DELETE"]);
  });

  test("unknown tools return an error result while listTools enumerates every endpoint", async () => {
    const server = createMcpServer(new AlertsManagementClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
