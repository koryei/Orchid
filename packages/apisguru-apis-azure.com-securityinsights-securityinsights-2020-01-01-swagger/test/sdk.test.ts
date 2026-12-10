import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type ActionResponse,
  type AlertRule,
  type DataConnector,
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
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers,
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

const SUB = "d0cfe6b2-9ac0-4464-9919-dccaee2e48c0";
const RG = "myRg";
const WS = "myWorkspace";
const WORKSPACE_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.OperationalInsights/workspaces/{workspaceName}/providers/Microsoft.SecurityInsights";
const WORKSPACE_BASE = `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.OperationalInsights/workspaces/${WS}/providers/Microsoft.SecurityInsights`;
const LOGIC_APP_ID = `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.Logic/workflows/MyAlerts`;

const scheduledRule: AlertRule = {
  id: `${WORKSPACE_BASE}/alertRules/73e01a99-5cd7-4139-a149-9f2736ff2ab5`,
  name: "73e01a99-5cd7-4139-a149-9f2736ff2ab5",
  kind: "Scheduled",
  type: "Microsoft.SecurityInsights/alertRules",
  properties: { displayName: "Rule2", enabled: true, severity: "High" },
};

const officeConnector: DataConnector = {
  id: `${WORKSPACE_BASE}/dataConnectors/73e01a99-5cd7-4139-a149-9f2736ff2ab5`,
  name: "73e01a99-5cd7-4139-a149-9f2736ff2ab5",
  kind: "Office365",
  type: "Microsoft.SecurityInsights/dataConnectors",
  properties: { dataTypes: { exchange: { state: "Enabled" } }, tenantId: SUB },
};

const action: ActionResponse = {
  name: "912bec42-cb66-4c03-ac63-1761b6898c3e",
  properties: { logicAppResourceId: LOGIC_APP_ID, workflowId: "cd3765391efd48549fd7681ded1d48d7" },
};

describe("SDK endpoint manifest", () => {
  test("covers all 13 OpenAPI operations with unique method/path pairs", () => {
    expect(SDK_ENDPOINTS).toHaveLength(13);
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(new Set(keys).size).toBe(SDK_ENDPOINTS.length);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.operationId.length).toBeGreaterThan(0);
      expect(["GET", "PUT", "POST", "DELETE"]).toContain(endpoint.method);
    }
    expect(keys).toContain("GET /providers/Microsoft.SecurityInsights/operations");
    expect(keys).toContain(`PUT ${WORKSPACE_TEMPLATE}/dataConnectors/{dataConnectorId}`);
    expect(keys).toContain(`GET ${WORKSPACE_TEMPLATE}/alertRules/{ruleId}/actions`);
  });
});

describe("OrchidClient", () => {
  test("listOperations sends api-version and decodes the payload", async () => {
    const payload = { value: [{ name: "Microsoft.SecurityInsights/alertRules/read" }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    await expect(client.listOperations()).resolves.toEqual(payload);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/providers/Microsoft.SecurityInsights/operations");
    expect(url.searchParams.get("api-version")).toBe("2020-01-01");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("listAlertRules builds the workspace-scoped path from client defaults", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [scheduledRule] }));
    const client = createClient({ fetch, subscriptionId: SUB, resourceGroupName: RG, workspaceName: WS });
    const result = await client.listAlertRules();
    expect(result.value[0]?.kind).toBe("Scheduled");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${WORKSPACE_BASE}/alertRules`);
  });

  test("getAlertRule and deleteAlertRule address the rule resource", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json(scheduledRule) : new Response(null, { status: 204 })
    );
    const client = new OrchidClient({ fetch, subscriptionId: SUB, resourceGroupName: RG, workspaceName: WS });
    const rule = await client.getAlertRule({ ruleId: "rule-1" });
    expect(rule.kind).toBe("Scheduled");
    await client.deleteAlertRule({ ruleId: "rule-1" });
    expect(calls[0]?.method).toBe("GET");
    expect(calls[1]?.method).toBe("DELETE");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${WORKSPACE_BASE}/alertRules/rule-1`);
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(`${WORKSPACE_BASE}/alertRules/rule-1`);
  });

  test("createOrUpdateAlertRule PUTs the JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json(scheduledRule, 201));
    const client = new OrchidClient({ fetch, subscriptionId: SUB, resourceGroupName: RG, workspaceName: WS });
    const result = await client.createOrUpdateAlertRule({ ruleId: "rule-1", body: scheduledRule });
    expect(result.name).toBe(scheduledRule.name);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(scheduledRule);
  });

  test("action helpers address nested action paths and send bodies", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ value: [action] }) : call === 2 ? json(action) : new Response(null, { status: 204 })
    );
    const client = new OrchidClient({ fetch, subscriptionId: SUB, resourceGroupName: RG, workspaceName: WS });
    await expect(client.listActions({ ruleId: "r1" })).resolves.toEqual({ value: [action] });
    await client.getAction({ ruleId: "r1", actionId: "a1" });
    await client.deleteAction({ ruleId: "r1", actionId: "a1" });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${WORKSPACE_BASE}/alertRules/r1/actions`);
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(`${WORKSPACE_BASE}/alertRules/r1/actions/a1`);
    expect(calls[2]?.method).toBe("DELETE");
  });

  test("createOrUpdateAction sends the action request body", async () => {
    const body = { properties: { logicAppResourceId: LOGIC_APP_ID } };
    const { fetch, calls } = mockFetch(() => json(action));
    const client = new OrchidClient({ fetch, subscriptionId: SUB, resourceGroupName: RG, workspaceName: WS });
    const created = await client.createOrUpdateAction({ ruleId: "r1", actionId: "a1", body });
    expect(created.properties?.workflowId).toBe(action.properties?.workflowId);
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);
  });

  test("data connector CRUD covers list, get, create and delete", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ value: [officeConnector] })
        : call === 2
          ? json(officeConnector)
          : call === 3
            ? json(officeConnector, 201)
            : new Response(null, { status: 204 })
    );
    const client = new OrchidClient({ fetch, subscriptionId: SUB, resourceGroupName: RG, workspaceName: WS });
    await expect(client.listDataConnectors()).resolves.toEqual({ value: [officeConnector] });
    await expect(client.getDataConnector({ dataConnectorId: "c1" })).resolves.toEqual(officeConnector);
    await client.createOrUpdateDataConnector({ dataConnectorId: "c1", body: officeConnector });
    await client.deleteDataConnector({ dataConnectorId: "c1" });
    expect(calls.map((call) => call.method)).toEqual(["GET", "GET", "PUT", "DELETE"]);
    expect(new URL(calls[3]?.url ?? "").pathname).toBe(`${WORKSPACE_BASE}/dataConnectors/c1`);
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: { code: "TooManyRequests" } }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({
      fetch,
      baseDelayMs: 1,
      maxRetries: 2,
      subscriptionId: SUB,
      resourceGroupName: RG,
      workspaceName: WS,
    });
    await expect(client.listDataConnectors()).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "Unavailable" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listOperations().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: "Unavailable" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx and rejects malformed JSON", async () => {
    const unauthorized = mockFetch(() => json({ error: { code: "Unauthorized" } }, 401));
    const client = new OrchidClient({ fetch: unauthorized.fetch, maxRetries: 3 });
    await expect(client.listOperations()).rejects.toThrow("HTTP 401");
    expect(unauthorized.calls).toHaveLength(1);

    const malformed = mockFetch(() => new Response("{not-json", { status: 200 }));
    const broken = new OrchidClient({ fetch: malformed.fetch, maxRetries: 0 });
    await expect(broken.listOperations()).rejects.toThrow("Malformed JSON response");
  });

  test("rejects unsafe base urls, unsafe path values and missing scope parameters", () => {
    expect(() =>
      new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/providers/Microsoft.SecurityInsights/operations")
    ).toThrow("Unsupported protocol");
    const client = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    expect(() => client.listAlertRules()).toThrow("subscriptionId");
    expect(() =>
      client.getAlertRule({ subscriptionId: SUB, resourceGroupName: RG, workspaceName: WS, ruleId: "../escape" })
    ).toThrow("Unsafe path parameter");
    expect(() =>
      client.getAlertRule({ subscriptionId: SUB, resourceGroupName: RG, workspaceName: WS, ruleId: "a\r\nb" })
    ).toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("exposes one strict tool per OpenAPI operation", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(keys).toContain(`${endpoint.method} ${endpoint.path}`);
    }
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("alert_rules_get handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(scheduledRule));
    const tools = createMcpTools(
      new OrchidClient({ fetch, subscriptionId: SUB, resourceGroupName: RG, workspaceName: WS })
    );
    const tool = tools.find((entry) => entry.name === "alert_rules_get");
    if (!tool) {
      throw new Error("alert_rules_get tool missing");
    }
    const result = await tool.handler({ ruleId: "rule-1" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(scheduledRule));
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${WORKSPACE_BASE}/alertRules/rule-1`);
  });

  test("data_connectors_create_or_update validates input and reports HTTP failures", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "BadRequest" } }, 400));
    const server = createMcpServer(
      new OrchidClient({ fetch, subscriptionId: SUB, resourceGroupName: RG, workspaceName: WS })
    );
    const invalid = await server.callTool("data_connectors_create_or_update", { dataConnectorId: "c1" });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const failure = await server.callTool("data_connectors_create_or_update", {
      dataConnectorId: "c1",
      body: { kind: "Office365" },
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("400:")).toBe(true);
  });

  test("alert_rules_delete returns an ok envelope for 204 responses", async () => {
    const { fetch } = mockFetch(() => new Response(null, { status: 204 }));
    const server = createMcpServer(
      new OrchidClient({ fetch, subscriptionId: SUB, resourceGroupName: RG, workspaceName: WS })
    );
    const result = await server.callTool("alert_rules_delete", { ruleId: "rule-1" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("ok");
  });

  test("unknown tools return an error result and listTools is complete", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
