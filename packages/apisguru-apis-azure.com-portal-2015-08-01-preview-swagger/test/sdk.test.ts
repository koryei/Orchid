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
const DASHBOARD = "testDashboard";
const DASHBOARD_PATH = `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Portal/dashboards/${DASHBOARD}`;

const dashboardBody: Dashboard = {
  location: "eastus",
  tags: { aKey: "aValue" },
  properties: {
    lenses: {
      aLens: { order: 1, parts: { aPart: { position: { colSpan: 3, rowSpan: 4, x: 1, y: 2 } } } },
    },
  },
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect([...SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)].sort()).toEqual(
      [
        "GET /providers/Microsoft.Portal/operations",
        "GET /subscriptions/{subscriptionId}/providers/Microsoft.Portal/dashboards",
        "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Portal/dashboards",
        "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Portal/dashboards/{dashboardName}",
        "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Portal/dashboards/{dashboardName}",
        "PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Portal/dashboards/{dashboardName}",
        "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Portal/dashboards/{dashboardName}",
      ].sort()
    );
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("PortalClient", () => {
  test("listOperations targets the management host with api-version and decodes JSON", async () => {
    const payload = {
      value: [{ name: "Microsoft.Portal/dashboards/read", isDataAction: "false" }],
      nextLink: "next",
    };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new PortalClient({ fetch, token: "secret-token" });
    const result = await client.listOperations();
    expect(result).toEqual(payload);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/providers/Microsoft.Portal/operations");
    expect(url.searchParams.get("api-version")).toBe("2015-08-01-preview");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer secret-token");
  });

  test("listDashboardsBySubscription and listDashboardsByResourceGroup build distinct paths", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch });
    await client.listDashboardsBySubscription(SUBSCRIPTION);
    await client.listDashboardsByResourceGroup(SUBSCRIPTION, RESOURCE_GROUP);
    const first = new URL(calls[0]?.url ?? "");
    const second = new URL(calls[1]?.url ?? "");
    expect(first.pathname).toBe(`/subscriptions/${SUBSCRIPTION}/providers/Microsoft.Portal/dashboards`);
    expect(second.pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Portal/dashboards`
    );
    expect(second.searchParams.get("api-version")).toBe("2015-08-01-preview");
  });

  test("getDashboard issues a GET and returns the dashboard payload", async () => {
    const { fetch, calls } = mockFetch(() => json(dashboardBody));
    const client = new PortalClient({ fetch });
    const result = await client.getDashboard(SUBSCRIPTION, RESOURCE_GROUP, DASHBOARD);
    expect(result).toEqual(dashboardBody);
    expect(calls[0]?.method).toBe("GET");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(DASHBOARD_PATH);
  });

  test("createOrUpdateDashboard sends a JSON body and updateDashboard uses PATCH", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json(dashboardBody) : json({ ...dashboardBody, tags: { aKey: "bValue" } })
    );
    const client = createClient({ fetch });
    const created = await client.createOrUpdateDashboard(
      SUBSCRIPTION,
      RESOURCE_GROUP,
      DASHBOARD,
      dashboardBody
    );
    expect(created).toEqual(dashboardBody);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(dashboardBody);

    const updated = await client.updateDashboard(SUBSCRIPTION, RESOURCE_GROUP, DASHBOARD, {
      tags: { aKey: "bValue" },
    });
    expect(calls[1]?.method).toBe("PATCH");
    expect(updated.tags).toEqual({ aKey: "bValue" });
  });

  test("deleteDashboard resolves on 200 and on 204", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ ok: true }) : new Response(null, { status: 204 })
    );
    const client = new PortalClient({ fetch });
    await expect(client.deleteDashboard(SUBSCRIPTION, RESOURCE_GROUP, DASHBOARD)).resolves.toBeUndefined();
    await expect(client.deleteDashboard(SUBSCRIPTION, RESOURCE_GROUP, DASHBOARD)).resolves.toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["DELETE", "DELETE"]);
  });

  test("retries 429 honouring Retry-After, then surfaces ApiError when 503 persists", async () => {
    const list = { value: [dashboardBody] };
    const flaky = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(list)
    );
    const client = new PortalClient({ fetch: flaky.fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listDashboardsBySubscription(SUBSCRIPTION)).resolves.toEqual(list);
    expect(flaky.calls).toHaveLength(2);

    const down = mockFetch(() => json({ message: "down" }, 503));
    const failing = new PortalClient({ fetch: down.fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await failing.listOperations().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(down.calls).toHaveLength(2);
  });

  test("rejects path traversal, malformed JSON and cross-origin base URLs", async () => {
    const traversal = new PortalClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(traversal.getDashboard(SUBSCRIPTION, "..", DASHBOARD)).rejects.toThrow(
      "Path traversal segment rejected"
    );

    const malformed = new PortalClient({
      fetch: mockFetch(() => new Response("{not-json")).fetch,
      maxRetries: 0,
    });
    await expect(malformed.listOperations()).rejects.toThrow("Malformed JSON response");

    expect(() => new PortalClient({ baseUrl: "ftp://example.test" }).buildUrl("/providers")).toThrow(
      "Unsupported protocol"
    );
  });
});

describe("MCP server", () => {
  test("exposes one strict Zod tool per OpenAPI operation", () => {
    expect([...MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)].sort()).toEqual(
      [...SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)].sort()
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
      dashboardName: "ab",
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("dashboards_get", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      dashboardName: DASHBOARD,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("dashboards_create_or_update tool forwards the parsed body and unknown tools fail", async () => {
    const { fetch, calls } = mockFetch(() => json(dashboardBody));
    const server = createMcpServer(new PortalClient({ fetch }));
    const result = await server.callTool("dashboards_create_or_update", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      dashboardName: DASHBOARD,
      body: dashboardBody,
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(DASHBOARD_PATH);
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(dashboardBody);

    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(7);
  });

  test("dashboards_delete tool deletes through the SDK", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const server = createMcpServer(new PortalClient({ fetch }));
    const result = await server.callTool("dashboards_delete", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      dashboardName: DASHBOARD,
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
    expect(calls[0]?.method).toBe("DELETE");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(DASHBOARD_PATH);
  });
});
