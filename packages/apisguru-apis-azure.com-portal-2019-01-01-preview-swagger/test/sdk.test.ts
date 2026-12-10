import { describe, expect, test } from "bun:test";
import {
  ApiError,
  PortalClient,
  SDK_ENDPOINTS,
  createClient,
  type Dashboard,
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
const RESOURCE_GROUP = "testRG";
const DASHBOARD_NAME = "testDashboard";
const DASHBOARD: Dashboard = {
  id: `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Portal/dashboards/${DASHBOARD_NAME}`,
  location: "eastus",
  name: DASHBOARD_NAME,
  properties: { lenses: { aLens: { order: 1, parts: {} } }, metadata: { metadata: { ColSpan: 2 } } },
  tags: { aKey: "aValue" },
  type: "Microsoft.Portal/dashboards",
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "GET /providers/Microsoft.Portal/operations",
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Portal/dashboards",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Portal/dashboards",
      "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Portal/dashboards/{dashboardName}",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Portal/dashboards/{dashboardName}",
      "PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Portal/dashboards/{dashboardName}",
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Portal/dashboards/{dashboardName}",
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("PortalClient", () => {
  test("listOperations targets the management host with api-version and decodes JSON", async () => {
    const payload = { value: [{ name: "Microsoft.Portal/dashboards/read" }], nextLink: "next" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new PortalClient({ fetch, token: "secret-token" });
    const result = await client.listOperations();
    expect(result).toEqual(payload);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/providers/Microsoft.Portal/operations");
    expect(url.searchParams.get("api-version")).toBe("2019-01-01-preview");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer secret-token");
  });

  test("dashboard list calls expand subscription and resource group scopes", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [DASHBOARD] }));
    const client = createClient({ fetch });
    const bySubscription = await client.listDashboardsBySubscription(SUBSCRIPTION);
    expect(bySubscription.value?.[0]?.name).toBe(DASHBOARD_NAME);
    await client.listDashboardsByResourceGroup(SUBSCRIPTION, RESOURCE_GROUP);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/providers/Microsoft.Portal/dashboards`
    );
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Portal/dashboards`
    );
  });

  test("getDashboard, createOrUpdateDashboard and updateDashboard hit the right verbs", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 3 ? json({ ...DASHBOARD, tags: { aKey: "bValue" } }) : json(DASHBOARD)
    );
    const client = new PortalClient({ fetch });
    const fetched = await client.getDashboard(SUBSCRIPTION, RESOURCE_GROUP, DASHBOARD_NAME);
    expect(fetched).toEqual(DASHBOARD);
    const created = await client.createOrUpdateDashboard(
      SUBSCRIPTION,
      RESOURCE_GROUP,
      DASHBOARD_NAME,
      DASHBOARD
    );
    expect(created).toEqual(DASHBOARD);
    const updated = await client.updateDashboard(SUBSCRIPTION, RESOURCE_GROUP, DASHBOARD_NAME, {
      tags: { aKey: "bValue" },
    });
    expect(updated.tags).toEqual({ aKey: "bValue" });

    expect(calls.map((call) => call.method)).toEqual(["GET", "PUT", "PATCH"]);
    expect(calls[1]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual(DASHBOARD);
    expect(JSON.parse(calls[2]?.body ?? "{}")).toEqual({ tags: { aKey: "bValue" } });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Portal/dashboards/${DASHBOARD_NAME}`
    );
  });

  test("deleteDashboard resolves on 204 and 200", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? new Response(null, { status: 204 }) : new Response(null, { status: 200 })
    );
    const client = createClient({ fetch });
    await expect(client.deleteDashboard(SUBSCRIPTION, RESOURCE_GROUP, DASHBOARD_NAME)).resolves.toBeUndefined();
    await expect(client.deleteDashboard(SUBSCRIPTION, RESOURCE_GROUP, DASHBOARD_NAME)).resolves.toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["DELETE", "DELETE"]);
  });

  test("retries 429 honouring Retry-After, then surfaces ApiError when 503 persists", async () => {
    const dashboards = { value: [DASHBOARD] };
    const flaky = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(dashboards)
    );
    const client = new PortalClient({ fetch: flaky.fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listDashboardsBySubscription(SUBSCRIPTION)).resolves.toEqual(dashboards);
    expect(flaky.calls).toHaveLength(2);

    const down = mockFetch(() => json({ error: { code: "Unavailable" } }, 503));
    const failing = new PortalClient({ fetch: down.fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await failing.listDashboardsBySubscription(SUBSCRIPTION).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: "Unavailable" } });
    }
    expect(down.calls).toHaveLength(2);
  });

  test("rejects path traversal, missing params, malformed JSON and cross-origin base URLs", async () => {
    const traversal = new PortalClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(traversal.getDashboard(SUBSCRIPTION, "..", DASHBOARD_NAME)).rejects.toThrow(
      "Path traversal segment rejected"
    );
    await expect(traversal.getDashboard("", RESOURCE_GROUP, DASHBOARD_NAME)).rejects.toThrow(
      "Missing path parameter: subscriptionId"
    );

    const malformed = new PortalClient({
      fetch: mockFetch(() => new Response("{not-json")).fetch,
      maxRetries: 0,
    });
    await expect(malformed.listOperations()).rejects.toThrow("Malformed JSON response");

    expect(() => new PortalClient({ baseUrl: "ftp://example.test" }).buildUrl("/providers")).toThrow(
      "Unsupported protocol"
    );
    await expect(
      new PortalClient({
        headers: { "X-Bad": "value\r\nInjected: 1" },
        fetch: mockFetch(() => json({})).fetch,
      }).listOperations()
    ).rejects.toThrow("Invalid CRLF sequence in header value");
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

  test("operations_list handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ value: [{ name: "op" }] }));
    const tools = createMcpTools(new PortalClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "operations_list");
    if (!tool) {
      throw new Error("operations_list tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"value\":[{\"name\":\"op\"}]}");
  });

  test("dashboards_get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "forbidden" }, 403));
    const server = createMcpServer(new PortalClient({ fetch }));
    const invalid = await server.callTool("dashboards_get", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      dashboardName: "no",
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("dashboards_get", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      dashboardName: DASHBOARD_NAME,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("dashboards_create_or_update forwards the parsed body and unknown tools fail", async () => {
    const { fetch, calls } = mockFetch(() => json(DASHBOARD));
    const server = createMcpServer(new PortalClient({ fetch }));
    const result = await server.callTool("dashboards_create_or_update", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      dashboardName: DASHBOARD_NAME,
      body: DASHBOARD,
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(DASHBOARD);

    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(7);
  });

  test("dashboards_delete returns a null payload on success", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const server = createMcpServer(new PortalClient({ fetch }));
    const result = await server.callTool("dashboards_delete", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      dashboardName: DASHBOARD_NAME,
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
    expect(calls[0]?.method).toBe("DELETE");
  });
});
