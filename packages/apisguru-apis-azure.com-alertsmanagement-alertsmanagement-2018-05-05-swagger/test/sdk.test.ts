import { describe, expect, test } from "bun:test";
import {
  AlertsManagementClient,
  ApiError,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
} from "../src/client";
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
const SMART = "a808445e-bb38-4751-85c2-1b109ccc1059";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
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

describe("AlertsManagementClient", () => {
  test("operationsList hits the provider operations path with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [{ name: "Microsoft.AlertsManagement/alerts/read" }] }));
    const client = new AlertsManagementClient({ fetch });
    const result = await client.operationsList();
    expect(result.value).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/providers/Microsoft.AlertsManagement/operations");
    expect(url.searchParams.get("api-version")).toBe("2018-05-05");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("alertsGetAll forwards filters as query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [], nextLink: "next" }));
    const client = createClient({ fetch, accessToken: "token-1" });
    const result = await client.alertsGetAll(SUB, { severity: "Sev1", alertState: "New", pageCount: 10 });
    expect(result.nextLink).toBe("next");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`/subscriptions/${SUB}/providers/Microsoft.AlertsManagement/alerts`);
    expect(url.searchParams.get("severity")).toBe("Sev1");
    expect(url.searchParams.get("alertState")).toBe("New");
    expect(url.searchParams.get("pageCount")).toBe("10");
    expect(url.searchParams.get("api-version")).toBe("2018-05-05");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
  });

  test("alertsGetById encodes path segments", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "x", name: "cpu alert" }));
    const client = new AlertsManagementClient({ fetch });
    const alert = await client.alertsGetById(SUB, ALERT);
    expect(alert.name).toBe("cpu alert");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`/subscriptions/${SUB}/providers/Microsoft.AlertsManagement/alerts/${ALERT}`);
  });

  test("alertsChangeState posts with the newState query parameter", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "cpu alert" }));
    const client = new AlertsManagementClient({ fetch });
    await client.alertsChangeState(SUB, ALERT, "Acknowledged");
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("POST");
    expect(url.pathname).toBe(
      `/subscriptions/${SUB}/providers/Microsoft.AlertsManagement/alerts/${ALERT}/changestate`
    );
    expect(url.searchParams.get("newState")).toBe("Acknowledged");
  });

  test("alertsGetHistory and alertsGetSummary return typed payloads", async () => {
    const history = { name: "h", properties: { alertId: ALERT, modifications: [{ modifiedBy: "System" }] } };
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/history") ? json(history) : json({ properties: { groupedby: "severity", total: 2 } })
    );
    const client = new AlertsManagementClient({ fetch });
    const hist = await client.alertsGetHistory(SUB, ALERT);
    expect(hist.properties?.alertId).toBe(ALERT);
    const summary = await client.alertsGetSummary(SUB, { groupby: "severity", includeSmartGroupsCount: true });
    expect(summary.properties?.total).toBe(2);
    const url = new URL(calls[1]?.url ?? "");
    expect(url.pathname).toBe(`/subscriptions/${SUB}/providers/Microsoft.AlertsManagement/alertsSummary`);
    expect(url.searchParams.get("groupby")).toBe("severity");
    expect(url.searchParams.get("includeSmartGroupsCount")).toBe("true");
  });

  test("smart group operations cover list, get, changeState and history", async () => {
    const { fetch, calls } = mockFetch((url) => {
      if (url.pathname.endsWith("/history")) return json({ properties: { smartGroupId: SMART } });
      if (url.pathname.endsWith("/changeState")) return json({ name: "cpu alert", properties: { alertsCount: 3 } });
      if (url.pathname.endsWith(SMART)) return json({ name: "cpu alert" });
      return json({ value: [{ name: "cpu alert" }] });
    });
    const client = new AlertsManagementClient({ fetch });
    const list = await client.smartGroupsGetAll(SUB, { severity: "Sev3", sortOrder: "desc" });
    expect(list.value).toHaveLength(1);
    expect((await client.smartGroupsGetById(SUB, SMART)).name).toBe("cpu alert");
    expect((await client.smartGroupsChangeState(SUB, SMART, "Closed")).properties?.alertsCount).toBe(3);
    expect((await client.smartGroupsGetHistory(SUB, SMART)).properties?.smartGroupId).toBe(SMART);
    expect(calls.map((c) => c.method)).toEqual(["GET", "GET", "POST", "GET"]);
    const listUrl = new URL(calls[0]?.url ?? "");
    expect(listUrl.searchParams.get("severity")).toBe("Sev3");
    expect(listUrl.searchParams.get("sortOrder")).toBe("desc");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: { message: "slow down" } }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new AlertsManagementClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.operationsList()).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "Unavailable" } }, 503));
    const client = new AlertsManagementClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.operationsList().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: "Unavailable" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "Unauthorized" } }, 401));
    const client = new AlertsManagementClient({ fetch, maxRetries: 3 });
    await expect(client.alertsGetById(SUB, ALERT)).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new AlertsManagementClient({ fetch, maxRetries: 0 });
    await expect(client.operationsList()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new AlertsManagementClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.operationsList({ signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols", () => {
    const ftpClient = new AlertsManagementClient({ baseUrl: "ftp://example.test" });
    expect(() => ftpClient.buildUrl("/providers/Microsoft.AlertsManagement/operations")).toThrow(
      "Unsupported protocol"
    );
  });

  test("blocks absolute and protocol-relative URLs in the path", () => {
    const client = new AlertsManagementClient({ baseUrl: "https://management.azure.com" });
    expect(() => client.buildUrl("https://evil.test/steal")).toThrow("Absolute URL not allowed in path");
    expect(() => client.buildUrl("//evil.test/steal")).toThrow("Absolute URL not allowed in path");
  });

  test("rejects empty path parameters", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new AlertsManagementClient({ fetch });
    await expect(client.alertsGetById("", ALERT)).rejects.toThrow("Path parameter must not be empty");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({ value: [] }));
    const client = new AlertsManagementClient({ fetch, headers: { "X-Test": "a\r\nInjected: 1" } });
    await expect(client.operationsList()).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(MCP_TOOLS).toHaveLength(10);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("operations_list handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ value: [{ name: "op" }] }));
    const tools = createMcpTools(new AlertsManagementClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "operations_list");
    if (!tool) {
      throw new Error("operations_list tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"value\":[{\"name\":\"op\"}]}");
  });

  test("alerts_get_by_id validates its required path parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "cpu alert" }));
    const server = createMcpServer(new AlertsManagementClient({ fetch }));
    const invalid = await server.callTool("alerts_get_by_id", { subscriptionId: SUB });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const valid = await server.callTool("alerts_get_by_id", { subscriptionId: SUB, alertId: ALERT });
    expect(valid.isError).toBeUndefined();
    expect(calls).toHaveLength(1);
  });

  test("alerts_change_state reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "NotFound" } }, 404));
    const server = createMcpServer(new AlertsManagementClient({ fetch }));
    const failure = await server.callTool("alerts_change_state", {
      subscriptionId: SUB,
      alertId: ALERT,
      newState: "Closed",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("smart_groups_get_all passes filters through to the SDK", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const server = createMcpServer(new AlertsManagementClient({ fetch }));
    const result = await server.callTool("smart_groups_get_all", { subscriptionId: SUB, timeRange: "7d" });
    expect(result.isError).toBeUndefined();
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`/subscriptions/${SUB}/providers/Microsoft.AlertsManagement/smartGroups`);
    expect(url.searchParams.get("timeRange")).toBe("7d");
  });

  test("unknown tools return an error result and listTools matches the catalogue", async () => {
    const server = createMcpServer(new AlertsManagementClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(10);
    expect(server.name).toContain("alertsmanagement");
  });
});
