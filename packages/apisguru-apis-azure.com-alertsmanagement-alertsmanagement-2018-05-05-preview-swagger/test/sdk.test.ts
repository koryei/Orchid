import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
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
    const headers = new Headers(init?.headers);
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers });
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

const SUB = "1e3ff1c0-771a-4119-a03b-be82a51e232d";
const ALERT = "66114d64-d9d9-478b-95c9-b789d6502100";
const GROUP = "a808445e-bb38-4751-85c2-1b109ccc1059";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS).toHaveLength(10);
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "GET /providers/Microsoft.AlertsManagement/operations",
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.AlertsManagement/alerts",
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.AlertsManagement/alerts/{alertId}",
      "POST /subscriptions/{subscriptionId}/providers/Microsoft.AlertsManagement/alerts/{alertId}/changestate",
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.AlertsManagement/alerts/{alertId}/history",
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.AlertsManagement/alertsSummary",
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.AlertsManagement/smartGroups",
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.AlertsManagement/smartGroups/{smartGroupId}",
      "POST /subscriptions/{subscriptionId}/providers/Microsoft.AlertsManagement/smartGroups/{smartGroupId}/changeState",
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.AlertsManagement/smartGroups/{smartGroupId}/history",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("operationsList hits the provider operations path with api-version", async () => {
    const payload = { value: [{ name: "Microsoft.AlertsManagement/alerts/read" }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.operationsList();
    expect(result).toEqual(payload);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/providers/Microsoft.AlertsManagement/operations");
    expect(url.searchParams.get("api-version")).toBe("2018-05-05-preview");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("alertsGetAll forwards every filter as query params", async () => {
    const payload = { value: [{ name: "cpu alert" }], nextLink: "https://management.azure.com/next" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = createClient({ fetch });
    const result = await client.alertsGetAll({
      subscriptionId: SUB,
      targetResourceGroup: "alertscorrelationrg",
      severity: "Sev3",
      alertState: "New",
      monitorCondition: "Fired",
      includePayload: true,
      pageCount: 25,
      sortBy: "severity",
      sortOrder: "asc",
      timeRange: "1d",
    });
    expect(result).toEqual(payload);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`/subscriptions/${SUB}/providers/Microsoft.AlertsManagement/alerts`);
    expect(url.searchParams.get("targetResourceGroup")).toBe("alertscorrelationrg");
    expect(url.searchParams.get("severity")).toBe("Sev3");
    expect(url.searchParams.get("alertState")).toBe("New");
    expect(url.searchParams.get("monitorCondition")).toBe("Fired");
    expect(url.searchParams.get("includePayload")).toBe("true");
    expect(url.searchParams.get("pageCount")).toBe("25");
    expect(url.searchParams.get("sortBy")).toBe("severity");
    expect(url.searchParams.get("sortOrder")).toBe("asc");
    expect(url.searchParams.get("timeRange")).toBe("1d");
    expect(url.searchParams.get("api-version")).toBe("2018-05-05-preview");
  });

  test("alertsGetById and alertsChangeState interpolate path params and use the right verbs", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "cpu alert" }));
    const client = new OrchidClient({ fetch });
    await client.alertsGetById({ subscriptionId: SUB, alertId: ALERT });
    await client.alertsChangeState({ subscriptionId: SUB, alertId: ALERT, newState: "Acknowledged" });
    expect(calls[0]?.method).toBe("GET");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUB}/providers/Microsoft.AlertsManagement/alerts/${ALERT}`
    );
    expect(calls[1]?.method).toBe("POST");
    const changeUrl = new URL(calls[1]?.url ?? "");
    expect(changeUrl.pathname).toBe(
      `/subscriptions/${SUB}/providers/Microsoft.AlertsManagement/alerts/${ALERT}/changestate`
    );
    expect(changeUrl.searchParams.get("newState")).toBe("Acknowledged");
  });

  test("alertsGetHistory, alertsGetSummary and smart group operations map to their paths", async () => {
    const { fetch, calls } = mockFetch(() => json({ ok: true }));
    const client = new OrchidClient({ fetch });
    await client.alertsGetHistory({ subscriptionId: SUB, alertId: ALERT });
    await client.alertsGetSummary({ subscriptionId: SUB, timeRange: "7d" });
    await client.smartGroupsGetAll({ subscriptionId: SUB, smartGroupState: "Acknowledged" });
    await client.smartGroupsGetById({ subscriptionId: SUB, smartGroupId: GROUP });
    await client.smartGroupsChangeState({ subscriptionId: SUB, smartGroupId: GROUP, newState: "Closed" });
    await client.smartGroupsGetHistory({ subscriptionId: SUB, smartGroupId: GROUP });
    const paths = calls.map((call) => new URL(call.url).pathname);
    expect(paths).toEqual([
      `/subscriptions/${SUB}/providers/Microsoft.AlertsManagement/alerts/${ALERT}/history`,
      `/subscriptions/${SUB}/providers/Microsoft.AlertsManagement/alertsSummary`,
      `/subscriptions/${SUB}/providers/Microsoft.AlertsManagement/smartGroups`,
      `/subscriptions/${SUB}/providers/Microsoft.AlertsManagement/smartGroups/${GROUP}`,
      `/subscriptions/${SUB}/providers/Microsoft.AlertsManagement/smartGroups/${GROUP}/changeState`,
      `/subscriptions/${SUB}/providers/Microsoft.AlertsManagement/smartGroups/${GROUP}/history`,
    ]);
    expect(calls[4]?.method).toBe("POST");
    expect(new URL(calls[1]?.url ?? "").searchParams.get("timeRange")).toBe("7d");
    expect(new URL(calls[2]?.url ?? "").searchParams.get("smartGroupState")).toBe("Acknowledged");
  });

  test("sends bearer authorization from a static token and an async provider", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    await new OrchidClient({ fetch, accessToken: "Bearer static-token" }).operationsList();
    await new OrchidClient({ fetch, accessToken: async () => "Bearer dynamic-token" }).operationsList();
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer static-token");
    expect(calls[1]?.headers.get("Authorization")).toBe("Bearer dynamic-token");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.operationsList()).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.operationsList().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "Unauthorized" } }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.operationsList()).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.operationsList()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.operationsList({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and unsafe path parameters", () => {
    const ftpClient = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => ftpClient.buildUrl("/providers/Microsoft.AlertsManagement/operations")).toThrow(
      "Unsupported protocol"
    );
    const httpsClient = new OrchidClient({ baseUrl: "https://management.azure.com" });
    expect(() =>
      httpsClient.buildUrl("/subscriptions/{subscriptionId}/alerts", { subscriptionId: "../admin" })
    ).toThrow("Unsafe path parameter");
    expect(() => httpsClient.buildUrl("/subscriptions/{subscriptionId}/alerts")).toThrow(
      "Missing required path parameter"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(10);
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("operations_list handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [{ name: "op" }] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "operations_list");
    if (!tool) {
      throw new Error("operations_list tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"value":[{"name":"op"}]}');
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/providers/Microsoft.AlertsManagement/operations");
  });

  test("alerts_change_state validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "Unauthorized" } }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("alerts_change_state", { subscriptionId: SUB, alertId: ALERT });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("alerts_change_state", {
      subscriptionId: SUB,
      alertId: ALERT,
      newState: "Closed",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("smart_groups_get_all handler passes filters through to the SDK", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("smart_groups_get_all", {
      subscriptionId: SUB,
      severity: "Sev1",
      timeRange: "30d",
    });
    expect(result.isError).toBeUndefined();
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("severity")).toBe("Sev1");
    expect(url.searchParams.get("timeRange")).toBe("30d");
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({ value: [] })).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(10);
  });
});
