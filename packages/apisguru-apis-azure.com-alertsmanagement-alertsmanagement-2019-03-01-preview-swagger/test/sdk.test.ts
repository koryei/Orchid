import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike, type SmartGroup } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
}

function mockFetch(handler: (url: URL, init: RequestInit | undefined, call: number) => Response): {
  fetch: FetchLike;
  calls: Recorded[];
} {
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

const SUBSCRIPTION = "dd91de05-d791-4ceb-b6dc-988682dc7d72";
const SCOPE = `subscriptions/${SUBSCRIPTION}/resourcegroups/rg/providers/microsoft.insights/components/appi`;
const SMART_GROUP_ID = "a808445e-bb38-4751-85c2-1b109ccc1059";
const ALERT_ID = "66114d64-d9d9-478b-95c9-b789d6502100";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "GET /providers/Microsoft.AlertsManagement/operations",
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.AlertsManagement/smartGroups",
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.AlertsManagement/smartGroups/{smartGroupId}",
      "POST /subscriptions/{subscriptionId}/providers/Microsoft.AlertsManagement/smartGroups/{smartGroupId}/changeState",
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.AlertsManagement/smartGroups/{smartGroupId}/history",
      "GET /{scope}/providers/Microsoft.AlertsManagement/alerts",
      "GET /{scope}/providers/Microsoft.AlertsManagement/alerts/{alertId}",
      "POST /{scope}/providers/Microsoft.AlertsManagement/alerts/{alertId}/changestate",
      "GET /{scope}/providers/Microsoft.AlertsManagement/alerts/{alertId}/history",
      "GET /{scope}/providers/Microsoft.AlertsManagement/alertsSummary",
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
    expect(calls[0]?.method).toBe("GET");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/providers/Microsoft.AlertsManagement/operations");
    expect(url.searchParams.get("api-version")).toBe("2019-03-01-preview");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("smartGroupsGetAll forwards filters and sorting as query params", async () => {
    const payload = { value: [{ name: "cpu alert" }], nextLink: "https://management.azure.com/next" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = createClient({ fetch, subscriptionId: SUBSCRIPTION });
    const result = await client.smartGroupsGetAll({
      severity: "Sev3",
      smartGroupState: "New",
      timeRange: "1d",
      pageCount: 25,
      sortBy: "lastModifiedDateTime",
      sortOrder: "desc",
      monitorCondition: "Fired",
    });
    expect(result).toEqual(payload);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`/subscriptions/${SUBSCRIPTION}/providers/Microsoft.AlertsManagement/smartGroups`);
    expect(url.searchParams.get("severity")).toBe("Sev3");
    expect(url.searchParams.get("smartGroupState")).toBe("New");
    expect(url.searchParams.get("timeRange")).toBe("1d");
    expect(url.searchParams.get("pageCount")).toBe("25");
    expect(url.searchParams.get("sortBy")).toBe("lastModifiedDateTime");
    expect(url.searchParams.get("sortOrder")).toBe("desc");
    expect(url.searchParams.get("monitorCondition")).toBe("Fired");
    expect(url.searchParams.get("api-version")).toBe("2019-03-01-preview");
  });

  test("smartGroupsChangeState issues a POST with newState", async () => {
    const payload: SmartGroup = { name: "cpu alert", properties: { smartGroupState: "Acknowledged" } };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch, subscriptionId: SUBSCRIPTION });
    const result = await client.smartGroupsChangeState({ smartGroupId: SMART_GROUP_ID, newState: "Acknowledged" });
    expect(result).toEqual(payload);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("POST");
    expect(url.pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/providers/Microsoft.AlertsManagement/smartGroups/${SMART_GROUP_ID}/changeState`
    );
    expect(url.searchParams.get("newState")).toBe("Acknowledged");
  });

  test("alertsGetAll keeps ARM scope slashes while encoding query values", async () => {
    const payload = { value: [{ name: "cpu alert" }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch, scope: SCOPE });
    await client.alertsGetAll({ severity: "Sev3", includeContext: true, alertState: "Acknowledged" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`/${SCOPE}/providers/Microsoft.AlertsManagement/alerts`);
    expect(url.searchParams.get("severity")).toBe("Sev3");
    expect(url.searchParams.get("includeContext")).toBe("true");
    expect(url.searchParams.get("alertState")).toBe("Acknowledged");
  });

  test("alertsGetById and alertsGetHistory resolve their distinct paths", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/history") ? json({ properties: { alertId: ALERT_ID } }) : json({ name: "cpu alert" })
    );
    const client = new OrchidClient({ fetch, scope: SCOPE });
    await client.alertsGetById({ alertId: ALERT_ID });
    const history = await client.alertsGetHistory({ alertId: ALERT_ID });
    expect(history.properties?.alertId).toBe(ALERT_ID);
    expect(calls).toHaveLength(2);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/${SCOPE}/providers/Microsoft.AlertsManagement/alerts/${ALERT_ID}`
    );
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(
      `/${SCOPE}/providers/Microsoft.AlertsManagement/alerts/${ALERT_ID}/history`
    );
  });

  test("alertsGetSummary requires groupby and sends it", async () => {
    const payload = { properties: { groupedby: "severity", total: 14189 } };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch, scope: SCOPE });
    const result = await client.alertsGetSummary({ groupby: "severity,alertState", includeSmartGroupsCount: true });
    expect(result.properties?.total).toBe(14189);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`/${SCOPE}/providers/Microsoft.AlertsManagement/alertsSummary`);
    expect(url.searchParams.get("groupby")).toBe("severity,alertState");
    expect(url.searchParams.get("includeSmartGroupsCount")).toBe("true");
  });

  test("missing required path parameters are rejected before any request", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await expect(client.smartGroupsGetById({ smartGroupId: SMART_GROUP_ID })).rejects.toThrow(
      "Missing required path parameter: subscriptionId"
    );
    await expect(client.alertsGetById({ alertId: ALERT_ID })).rejects.toThrow("Missing required path parameter: scope");
    expect(calls).toHaveLength(0);
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.operationsList()).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError once retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "Unavailable" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.operationsList().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: "Unavailable" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "InvalidAuthenticationToken" } }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.operationsList()).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.operationsList()).rejects.toThrow("Malformed JSON response");
  });

  test("empty 200 bodies resolve to undefined", async () => {
    const { fetch } = mockFetch(() => new Response("", { status: 200 }));
    const client = new OrchidClient({ fetch });
    const result: unknown = await client.smartGroupsGetHistory({
      subscriptionId: SUBSCRIPTION,
      smartGroupId: SMART_GROUP_ID,
    });
    expect(result).toBeUndefined();
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.operationsList({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("sends the bearer token and custom headers", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch, token: "test-token", headers: { "x-ms-client": "orchid" } });
    await client.operationsList();
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer test-token");
    expect(calls[0]?.headers.get("x-ms-client")).toBe("orchid");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch, headers: { "x-bad": "a\r\nb" } });
    await expect(client.operationsList()).rejects.toThrow("Invalid CRLF sequence in header value");
  });

  test("rejects cross-origin nextLink and unsupported protocols", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch });
    await expect(client.nextPage("https://evil.test/steal")).rejects.toThrow("URL origin mismatch (SSRF blocked)");
    expect(calls).toHaveLength(0);
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/providers")).toThrow(
      "Unsupported protocol"
    );
  });

  test("nextPage follows a same-origin nextLink", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [{ name: "second" }] }));
    const client = new OrchidClient({ fetch });
    const page = await client.nextPage<{ value: { name: string }[] }>(
      "https://management.azure.com/subscriptions/x/providers/Microsoft.AlertsManagement/alerts?api-version=2019-03-01-preview&page=2"
    );
    expect(page.value[0]?.name).toBe("second");
    expect(new URL(calls[0]?.url ?? "").searchParams.get("page")).toBe("2");
  });

  test("path parameters reject traversal segments", () => {
    const client = new OrchidClient({ subscriptionId: "..", scope: SCOPE });
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}/x", { pathParams: { subscriptionId: ".." } })).toThrow(
      "Unsafe path segment"
    );
    expect(() => client.buildUrl("/{scope}/x", { pathParams: { scope: "subscriptions/../secret" } })).toThrow(
      "Unsafe path segment"
    );
  });
});

describe("MCP server", () => {
  test("exposes one strict-schema tool per OpenAPI operation", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.operationId.length).toBeGreaterThan(0);
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("operations_list handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ value: [{ name: "Microsoft.AlertsManagement/alerts/read" }] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "operations_list");
    if (!tool) {
      throw new Error("operations_list tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"value":[{"name":"Microsoft.AlertsManagement/alerts/read"}]}');
  });

  test("alert tools validate input and report HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "BadRequest" } }, 400));
    const server = createMcpServer(new OrchidClient({ fetch, scope: SCOPE }));
    const invalid = await server.callTool("alerts_get_by_id", { alertId: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("alerts_get_by_id", { alertId: ALERT_ID });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("400:")).toBe(true);
  });

  test("smart group tools work end to end through the server", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/changeState") ? json({ properties: { smartGroupState: "Closed" } }) : json({ value: [] })
    );
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUBSCRIPTION }));
    const changed = await server.callTool("smart_groups_change_state", {
      smartGroupId: SMART_GROUP_ID,
      newState: "Closed",
    });
    expect(changed.isError).toBeUndefined();
    expect(changed.content[0]?.text).toContain("Closed");
    await server.callTool("smart_groups_get_all", { severity: "Sev1" });
    const last = new URL(calls[calls.length - 1]?.url ?? "");
    expect(last.searchParams.get("severity")).toBe("Sev1");
    expect(calls[0]?.method).toBe("POST");
  });

  test("alerts_get_summary requires groupby", async () => {
    const { fetch } = mockFetch(() => json({ properties: { total: 1 } }));
    const server = createMcpServer(new OrchidClient({ fetch, scope: SCOPE }));
    const invalid = await server.callTool("alerts_get_summary", {});
    expect(invalid.isError).toBe(true);
    const valid = await server.callTool("alerts_get_summary", { groupby: "severity" });
    expect(valid.isError).toBeUndefined();
    expect(valid.content[0]?.text).toBe('{"properties":{"total":1}}');
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
