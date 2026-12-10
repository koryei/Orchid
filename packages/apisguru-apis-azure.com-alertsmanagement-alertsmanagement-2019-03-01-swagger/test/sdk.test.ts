import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  encodeScope,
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

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS).toHaveLength(10);
    expect(new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).size).toBe(10);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
    expect(SDK_ENDPOINTS.filter((e) => e.method === "POST")).toHaveLength(2);
  });
});

describe("OrchidClient", () => {
  test("operationsList hits the provider operations path with the api-version", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [{ name: "Microsoft.AlertsManagement/alerts/read" }] }));
    const client = new OrchidClient({ fetch });
    const result = await client.operationsList();
    expect(result.value).toHaveLength(1);
    expect(calls[0]?.url).toBe(
      "https://management.azure.com/providers/Microsoft.AlertsManagement/operations?api-version=2019-03-01"
    );
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("smartGroupsGetAll forwards filters and sorting as query params", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [{ name: "cpu alert" }] }));
    const client = createClient({ fetch });
    const result = await client.smartGroupsGetAll({
      subscriptionId: "sub-1",
      severity: "Sev1",
      monitorCondition: "Fired",
      smartGroupState: "New",
      timeRange: "1d",
      pageCount: 25,
      sortBy: "lastModifiedDateTime",
      sortOrder: "desc",
    });
    expect(result.value?.[0]?.name).toBe("cpu alert");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/subscriptions/sub-1/providers/Microsoft.AlertsManagement/smartGroups");
    expect(url.searchParams.get("severity")).toBe("Sev1");
    expect(url.searchParams.get("monitorCondition")).toBe("Fired");
    expect(url.searchParams.get("smartGroupState")).toBe("New");
    expect(url.searchParams.get("timeRange")).toBe("1d");
    expect(url.searchParams.get("pageCount")).toBe("25");
    expect(url.searchParams.get("sortBy")).toBe("lastModifiedDateTime");
    expect(url.searchParams.get("sortOrder")).toBe("desc");
    expect(url.searchParams.get("api-version")).toBe("2019-03-01");
  });

  test("smartGroupsChangeState posts to changeState with the new state", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ name: "cpu alert", properties: { smartGroupState: "Acknowledged" } })
    );
    const client = new OrchidClient({ fetch, baseUrl: "https://management.azure.com/" });
    const result = await client.smartGroupsChangeState({
      subscriptionId: "sub-1",
      smartGroupId: "sg-9",
      newState: "Acknowledged",
    });
    expect(result.properties?.smartGroupState).toBe("Acknowledged");
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("POST");
    expect(url.pathname).toBe(
      "/subscriptions/sub-1/providers/Microsoft.AlertsManagement/smartGroups/sg-9/changeState"
    );
    expect(url.searchParams.get("newState")).toBe("Acknowledged");
  });

  test("alertsGetAll builds a scope-preserving path and forwards every filter", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [], nextLink: "https://next" }));
    const client = new OrchidClient({ fetch });
    await client.alertsGetAll({
      scope: "subscriptions/sub-1/resourcegroups/rg",
      severity: "Sev3",
      alertState: "Acknowledged",
      includeContext: true,
      includeEgressConfig: false,
      select: "essentials",
      timeRange: "7d",
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/subscriptions/sub-1/resourcegroups/rg/providers/Microsoft.AlertsManagement/alerts");
    expect(url.searchParams.get("severity")).toBe("Sev3");
    expect(url.searchParams.get("alertState")).toBe("Acknowledged");
    expect(url.searchParams.get("includeContext")).toBe("true");
    expect(url.searchParams.get("includeEgressConfig")).toBe("false");
    expect(url.searchParams.get("select")).toBe("essentials");
    expect(url.searchParams.get("timeRange")).toBe("7d");
  });

  test("alertsGetSummary joins grouped-by fields with a comma", async () => {
    const { fetch, calls } = mockFetch(() => json({ properties: { total: 3 } }));
    const client = new OrchidClient({ fetch });
    const summary = await client.alertsGetSummary({
      scope: "subscriptions/sub-1",
      groupby: ["severity", "alertState"],
      includeSmartGroupsCount: true,
    });
    expect(summary.properties?.total).toBe(3);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/subscriptions/sub-1/providers/Microsoft.AlertsManagement/alertsSummary");
    expect(url.searchParams.get("groupby")).toBe("severity,alertState");
    expect(url.searchParams.get("includeSmartGroupsCount")).toBe("true");
  });

  test("alertsGetSummary accepts a single grouping field as a string", async () => {
    const { fetch, calls } = mockFetch(() => json({ properties: { total: 1 } }));
    const client = new OrchidClient({ fetch });
    await client.alertsGetSummary({ scope: "subscriptions/sub-1", groupby: "severity" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("groupby")).toBe("severity");
  });

  test("sends the bearer token and custom headers", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "a-1" }));
    const client = new OrchidClient({ fetch, accessToken: "token-value", headers: { "x-ms-client": "orchid" } });
    await client.alertsGetById({ scope: "subscriptions/sub-1", alertId: "a-1" });
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
    expect(calls[0]?.headers.get("x-ms-client")).toBe("orchid");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch, headers: { "x-ms-client": "evil\r\nInjected: 1" } });
    await expect(client.operationsList()).rejects.toThrow("Invalid CRLF sequence in header value");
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
    const { fetch, calls } = mockFetch(() => json({ error: { message: "unauthorized" } }, 401));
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
    await expect(client.operationsList({ signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols in buildUrl", () => {
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/alerts")).toThrow(
      "Unsupported protocol"
    );
  });
});

describe("encodeScope", () => {
  test("keeps ARM separators and percent-encodes reserved characters", () => {
    expect(encodeScope("subscriptions/sub-1/resourceGroups/rg")).toBe("subscriptions/sub-1/resourceGroups/rg");
    expect(encodeScope("/subscriptions/sub 1")).toBe("subscriptions/sub%201");
    expect(encodeScope("subscriptions/a?b#c")).toBe("subscriptions/a%3Fb%23c");
  });

  test("rejects empty and traversal scopes", () => {
    expect(() => encodeScope("")).toThrow("scope must not be empty");
    expect(() => encodeScope("subscriptions/../secrets")).toThrow("path traversal segment rejected");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("operations_list handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ value: [{ name: "read" }] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "operations_list");
    if (!tool) {
      throw new Error("operations_list tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"value":[{"name":"read"}]}');
  });

  test("alerts_get_all validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { message: "bad scope" } }, 400));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("alerts_get_all", { scope: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("alerts_get_all", { scope: "subscriptions/sub-1" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("400:")).toBe(true);
  });

  test("alerts_change_state handler posts the new state", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "cpu alert" }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("alerts_change_state", {
      scope: "subscriptions/sub-1",
      alertId: "alert-1",
      newState: "Closed",
    });
    expect(result.isError).toBeUndefined();
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("POST");
    expect(url.pathname).toBe("/subscriptions/sub-1/providers/Microsoft.AlertsManagement/alerts/alert-1/changestate");
    expect(url.searchParams.get("newState")).toBe("Closed");
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({ value: [] })).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(10);
  });
});
