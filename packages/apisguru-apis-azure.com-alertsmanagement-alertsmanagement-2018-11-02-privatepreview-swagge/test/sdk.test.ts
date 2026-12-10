import { describe, expect, test } from "bun:test";
import { AlertsManagementClient, AlertsManagementApiError, SDK_ENDPOINTS, buildUrl } from "../src/client";
import { MCP_TOOLS, MCP_TOOLS_BY_NAME, callMcpTool } from "../src/mcp";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
  body: BodyInit | null | undefined;
}

type Responder = (call: RecordedCall, index: number) => Response | Promise<Response>;

/**
 * Stateful mock HTTP transport: records every call and replays a scripted
 * sequence of responses so retry/backoff behaviour can be asserted.
 */
function mockTransport(responder: Responder): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const fetchImpl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const call: RecordedCall = {
      url: String(input),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: init?.body,
    };
    calls.push(call);
    return responder(call, calls.length - 1);
  };
  return { fetch: fetchImpl as typeof globalThis.fetch, calls };
}

function jsonResponse(status: number, payload: unknown, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function makeClient(
  fetchImpl: typeof globalThis.fetch,
  extra: { maxRetries?: number; baseDelayMs?: number; token?: string } = {}
): AlertsManagementClient {
  return new AlertsManagementClient({
    baseUrl: "https://management.azure.com",
    token: extra.token ?? "test-token",
    fetch: fetchImpl,
    maxRetries: extra.maxRetries ?? 0,
    baseDelayMs: extra.baseDelayMs ?? 1,
  });
}

const SUB = "1e3ff1c0-771a-4119-a03b-be82a51e232d";
const RG = "alertscorrelationrg";
const BASE = `https://management.azure.com/subscriptions/${SUB}/providers/Microsoft.AlertsManagement`;

describe("AlertsManagementClient", () => {
  test("listOperations hits the provider operations path with api-version", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { value: [{ name: "Microsoft.AlertsManagement/alerts/read" }] }));
    const client = makeClient(fetch);
    const result = await client.listOperations();
    expect(result).toEqual({ value: [{ name: "Microsoft.AlertsManagement/alerts/read" }] });
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url).toBe(
      "https://management.azure.com/providers/Microsoft.AlertsManagement/operations?api-version=2018-11-02-privatepreview"
    );
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer test-token");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("listAlerts forwards filters and keeps api-version pinned", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { value: [] }));
    const client = makeClient(fetch);
    await client.listAlerts(SUB, { severity: "Sev1", timeRange: "1d", includePayload: true });
    const url = new URL(String(calls[0]?.url));
    expect(url.pathname).toBe(`/subscriptions/${SUB}/providers/Microsoft.AlertsManagement/alerts`);
    expect(url.searchParams.get("severity")).toBe("Sev1");
    expect(url.searchParams.get("timeRange")).toBe("1d");
    expect(url.searchParams.get("includePayload")).toBe("true");
    expect(url.searchParams.get("api-version")).toBe("2018-11-02-privatepreview");
  });

  test("changeAlertState sends newState as a query parameter with no body", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { name: "cpu alert", properties: { alertState: "Acknowledged" } }));
    const client = makeClient(fetch);
    const alert = await client.changeAlertState(SUB, "66114d64-d9d9-478b-95c9-b789d6502100", "Acknowledged");
    expect(alert).toEqual({ name: "cpu alert", properties: { alertState: "Acknowledged" } });
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.body).toBeUndefined();
    const url = new URL(String(calls[0]?.url));
    expect(url.pathname).toBe(`/subscriptions/${SUB}/providers/Microsoft.AlertsManagement/alerts/66114d64-d9d9-478b-95c9-b789d6502100/changestate`);
    expect(url.searchParams.get("newState")).toBe("Acknowledged");
  });

  test("createOrUpdateActionRule sends a JSON body on PUT", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { name: "rule-1", properties: { status: "enabled" } }));
    const client = makeClient(fetch);
    const payload = { location: "global", properties: { status: "enabled" } };
    const rule = await client.createOrUpdateActionRule(SUB, RG, "rule-1", payload);
    expect(rule).toEqual({ name: "rule-1", properties: { status: "enabled" } });
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(String(calls[0]?.body))).toEqual(payload);
    expect(String(calls[0]?.url)).toContain(
      `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.AlertsManagement/actionRules/rule-1`
    );
  });

  test("deleteActionRule tolerates an empty 200 response body", async () => {
    const { fetch, calls } = mockTransport(() => new Response(null, { status: 200 }));
    const client = makeClient(fetch);
    await expect(client.deleteActionRule(SUB, RG, "rule-1")).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("patchActionRule sends a PATCH with a partial payload", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { name: "rule-1" }));
    const client = makeClient(fetch);
    await client.patchActionRule(SUB, RG, "rule-1", { tags: { env: "prod" } });
    expect(calls[0]?.method).toBe("PATCH");
    expect(JSON.parse(String(calls[0]?.body))).toEqual({ tags: { env: "prod" } });
  });

  test("getSmartGroupHistory returns the modification list", async () => {
    const { fetch, calls } = mockTransport(() =>
      jsonResponse(200, { properties: { modifications: [{ modificationEvent: "SmartGroupCreated" }] } })
    );
    const client = makeClient(fetch);
    const history = await client.getSmartGroupHistory(SUB, "a808445e-bb38-4751-85c2-1b109ccc1059");
    expect(history).toEqual({ properties: { modifications: [{ modificationEvent: "SmartGroupCreated" }] } });
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer test-token");
  });

  test("retries a 429 response honouring Retry-After and succeeds", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0 ? jsonResponse(429, { message: "throttled" }, { "Retry-After": "0" }) : jsonResponse(200, { value: [] })
    );
    const client = makeClient(fetch, { maxRetries: 2, baseDelayMs: 1 });
    const result = await client.listSmartGroups(SUB);
    expect(result).toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("surfaces an AlertsManagementApiError carrying status and parsed body", async () => {
    const { fetch } = mockTransport(() =>
      jsonResponse(400, { error: { code: "BadRequest", message: "Invalid subscription id" } })
    );
    const client = makeClient(fetch);
    const err = await client.getAlert(SUB, "alert-1").catch((e: unknown) => e);
    expect(err instanceof AlertsManagementApiError).toBe(true);
    const apiError = err as AlertsManagementApiError;
    expect(apiError.status).toBe(400);
    expect((apiError.body as { error: { message: string } }).error.message).toBe("Invalid subscription id");
  });

  test("refreshes the bearer token through getToken for each request", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, {}));
    let counter = 0;
    const client = new AlertsManagementClient({
      fetch,
      maxRetries: 0,
      getToken: () => {
        counter += 1;
        return `token-${counter}`;
      },
    });
    await client.listOperations();
    await client.listOperations();
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(calls[1]?.headers.get("Authorization")).toBe("Bearer token-2");
  });

  test("aborts a request that exceeds the configured timeout", async () => {
    const hangingFetch = ((_input: RequestInfo | URL, init?: RequestInit) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
      })) as typeof globalThis.fetch;
    const client = new AlertsManagementClient({ fetch: hangingFetch, maxRetries: 0, timeoutMs: 5 });
    await expect(client.listOperations()).rejects.toThrow("aborted");
  });
});

describe("buildUrl", () => {
  test("encodes path parameters and appends query strings", () => {
    const url = buildUrl("https://management.azure.com", "/subscriptions/{subscriptionId}/alerts", { subscriptionId: SUB }, {
      "api-version": "2018-11-02-privatepreview",
      severity: "Sev2",
      skip: undefined,
    });
    expect(url).toBe(
      `https://management.azure.com/subscriptions/${SUB}/alerts?api-version=2018-11-02-privatepreview&severity=Sev2`
    );
  });

  test("rejects path traversal attempts", () => {
    expect(() => buildUrl("https://management.azure.com", "/subscriptions/{subscriptionId}/alerts", { subscriptionId: "../admin" })).toThrow();
  });

  test("rejects non-http protocols (SSRF)", () => {
    expect(() => buildUrl("file:///etc/passwd", "/providers/Microsoft.AlertsManagement/operations")).toThrow();
  });

  test("missing path parameters are rejected", () => {
    expect(() => buildUrl("https://management.azure.com", "/subscriptions/{subscriptionId}/alerts", {})).toThrow(
      "Missing required path parameter"
    );
  });
});

describe("MCP tools", () => {
  test("exposes one tool per SDK endpoint with schema and handler", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.description.length).toBeGreaterThan(0);
    }
    const sdkKeys = new Set(SDK_ENDPOINTS.map((ep) => `${ep.method} ${ep.path}`));
    const mcpKeys = new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`));
    expect([...sdkKeys].sort()).toEqual([...mcpKeys].sort());
  });

  test("alerts_get_all handler reaches the SDK client with filters", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { value: [{ name: "cpu alert" }] }));
    const client = makeClient(fetch);
    const result = await callMcpTool("alerts_get_all", { subscriptionId: SUB, severity: "Sev3", timeRange: "7d" }, client);
    expect(result).toEqual({ value: [{ name: "cpu alert" }] });
    const url = new URL(String(calls[0]?.url));
    expect(url.pathname).toBe(`/subscriptions/${SUB}/providers/Microsoft.AlertsManagement/alerts`);
    expect(url.searchParams.get("severity")).toBe("Sev3");
    expect(url.searchParams.get("timeRange")).toBe("7d");
    expect(url.searchParams.get("api-version")).toBe("2018-11-02-privatepreview");
  });

  test("action_rules_create_update validates and forwards the body", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { name: "rule-1" }));
    const client = makeClient(fetch);
    const body = { location: "global", properties: { status: "enabled" } };
    const result = await callMcpTool(
      "action_rules_create_update",
      { subscriptionId: SUB, resourceGroup: RG, actionRuleName: "rule-1", body },
      client
    );
    expect(result).toEqual({ name: "rule-1" });
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(String(calls[0]?.body))).toEqual(body);
    expect(new URL(String(calls[0]?.url)).searchParams.get("api-version")).toBe("2018-11-02-privatepreview");
  });

  test("smart_groups_change_state passes newState through to the client", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { properties: { smartGroupState: "Closed" } }));
    const client = makeClient(fetch);
    await callMcpTool("smart_groups_change_state", { subscriptionId: SUB, smartGroupId: "sg-1", newState: "Closed" }, client);
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(String(calls[0]?.url)).searchParams.get("newState")).toBe("Closed");
  });

  test("an explicit apiVersion override replaces the default", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, {}));
    const client = makeClient(fetch);
    await callMcpTool("operations_list", { apiVersion: "2018-05-05" }, client);
    expect(new URL(String(calls[0]?.url)).searchParams.get("api-version")).toBe("2018-05-05");
  });

  test("rejects arguments that violate the strict input schema", () => {
    const tool = MCP_TOOLS_BY_NAME.get("alerts_get_by_id");
    expect(tool).toBeDefined();
    expect(tool?.inputSchema.safeParse({}).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ subscriptionId: SUB, alertId: "a-1", extra: true }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ subscriptionId: "../etc", alertId: "a-1" }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ subscriptionId: SUB, alertId: "a-1" }).success).toBe(true);
  });

  test("rejects unknown tool names", async () => {
    const { fetch } = mockTransport(() => jsonResponse(200, {}));
    const client = makeClient(fetch);
    await expect(callMcpTool("does_not_exist", {}, client)).rejects.toThrow("Unknown MCP tool");
  });
});

describe("package wiring", () => {
  test("SDK_ENDPOINTS is deduplicated and fully formed", () => {
    const keys = SDK_ENDPOINTS.map((ep) => `${ep.method} ${ep.path}`);
    expect(new Set(keys).size).toBe(keys.length);
    for (const ep of SDK_ENDPOINTS) {
      expect(ep.operationId.length).toBeGreaterThan(0);
      expect(ep.path.startsWith("/")).toBe(true);
      expect(["GET", "POST", "PUT", "PATCH", "DELETE"]).toContain(ep.method);
    }
  });
});
