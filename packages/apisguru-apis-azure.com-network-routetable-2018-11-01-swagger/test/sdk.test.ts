import { describe, expect, test } from "bun:test";
import {
  ApiError,
  RouteTableClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type RouteTable,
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
const RESOURCE_GROUP = "rg1";
const ROUTE_TABLE = "testrt";
const ROUTE = "route1";

const ROUTE_TABLE_RESOURCE: RouteTable = {
  id: `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Network/routeTables/${ROUTE_TABLE}`,
  location: "westus",
  name: ROUTE_TABLE,
  properties: { provisioningState: "Succeeded", routes: [] },
  type: "Microsoft.Network/routeTables",
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/routeTables",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeTables",
      "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeTables/{routeTableName}",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeTables/{routeTableName}",
      "PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeTables/{routeTableName}",
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeTables/{routeTableName}",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeTables/{routeTableName}/routes",
      "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeTables/{routeTableName}/routes/{routeName}",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeTables/{routeTableName}/routes/{routeName}",
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeTables/{routeTableName}/routes/{routeName}",
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("RouteTableClient", () => {
  test("routeTablesListAll targets the management host with api-version and decodes JSON", async () => {
    const payload = { value: [ROUTE_TABLE_RESOURCE], nextLink: "next" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new RouteTableClient({ fetch, token: "secret-token" });
    const result = await client.routeTablesListAll(SUBSCRIPTION);
    expect(result).toEqual(payload);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(`/subscriptions/${SUBSCRIPTION}/providers/Microsoft.Network/routeTables`);
    expect(url.searchParams.get("api-version")).toBe("2018-11-01");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer secret-token");
  });

  test("routeTablesList and routesList build nested resource paths", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch });
    await client.routeTablesList(SUBSCRIPTION, RESOURCE_GROUP);
    await client.routesList({
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      routeTableName: ROUTE_TABLE,
    });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Network/routeTables`
    );
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Network/routeTables/${ROUTE_TABLE}/routes`
    );
    expect(new URL(calls[1]?.url ?? "").searchParams.get("api-version")).toBe("2018-11-01");
  });

  test("routeTablesGet forwards $expand and routeTablesUpdateTags sends a PATCH body", async () => {
    const { fetch, calls } = mockFetch(() => json(ROUTE_TABLE_RESOURCE));
    const client = new RouteTableClient({ fetch });
    await client.routeTablesGet(
      { subscriptionId: SUBSCRIPTION, resourceGroupName: RESOURCE_GROUP, routeTableName: ROUTE_TABLE },
      "routes"
    );
    expect(new URL(calls[0]?.url ?? "").searchParams.get("$expand")).toBe("routes");

    await client.routeTablesUpdateTags(
      { subscriptionId: SUBSCRIPTION, resourceGroupName: RESOURCE_GROUP, routeTableName: ROUTE_TABLE },
      { tags: { tag1: "value1" } }
    );
    expect(calls[1]?.method).toBe("PATCH");
    expect(calls[1]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual({ tags: { tag1: "value1" } });
  });

  test("routeTablesCreateOrUpdate sends a PUT body and routeTablesDelete resolves on 200", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json(ROUTE_TABLE_RESOURCE) : new Response(null, { status: 200 })
    );
    const client = createClient({ fetch });
    const params = {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      routeTableName: ROUTE_TABLE,
    };
    const created = await client.routeTablesCreateOrUpdate(params, ROUTE_TABLE_RESOURCE);
    expect(created).toEqual(ROUTE_TABLE_RESOURCE);
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(ROUTE_TABLE_RESOURCE);

    await expect(client.routeTablesDelete(params)).resolves.toBeUndefined();
    expect(calls[1]?.method).toBe("DELETE");
  });

  test("routesGet, routesCreateOrUpdate and routesDelete hit the route endpoint", async () => {
    const route = {
      id: "route-id",
      name: ROUTE,
      properties: { addressPrefix: "10.0.3.0/24", nextHopType: "Internet" as const },
    };
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 3 ? new Response(null, { status: 204 }) : json(route)
    );
    const client = new RouteTableClient({ fetch });
    const params = {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      routeTableName: ROUTE_TABLE,
      routeName: ROUTE,
    };
    expect(await client.routesGet(params)).toEqual(route);
    expect(await client.routesCreateOrUpdate(params, route)).toEqual(route);
    await expect(client.routesDelete(params)).resolves.toBeUndefined();
    expect(calls[1]?.method).toBe("PUT");
    expect(calls[2]?.method).toBe("DELETE");
    expect(new URL(calls[2]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Network/routeTables/${ROUTE_TABLE}/routes/${ROUTE}`
    );
  });

  test("retries 429 honouring Retry-After, then surfaces ApiError when 503 persists", async () => {
    const flaky = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new RouteTableClient({ fetch: flaky.fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.routeTablesListAll(SUBSCRIPTION)).resolves.toEqual({ value: [] });
    expect(flaky.calls).toHaveLength(2);

    const down = mockFetch(() => json({ message: "down" }, 503));
    const failing = new RouteTableClient({ fetch: down.fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await failing.routeTablesListAll(SUBSCRIPTION).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(down.calls).toHaveLength(2);
  });

  test("rejects path traversal, malformed JSON and cross-origin base URLs", async () => {
    const traversal = new RouteTableClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(
      traversal.routeTablesGet({
        subscriptionId: SUBSCRIPTION,
        resourceGroupName: "..",
        routeTableName: ROUTE_TABLE,
      })
    ).rejects.toThrow("Path traversal segment rejected");

    const malformed = new RouteTableClient({
      fetch: mockFetch(() => new Response("{not-json")).fetch,
      maxRetries: 0,
    });
    await expect(malformed.routeTablesListAll(SUBSCRIPTION)).rejects.toThrow("Malformed JSON response");

    expect(() => new RouteTableClient({ baseUrl: "ftp://example.test" }).buildUrl("/providers")).toThrow(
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

  test("route_tables_list_all handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ value: [ROUTE_TABLE_RESOURCE] }));
    const tools = createMcpTools(new RouteTableClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "route_tables_list_all");
    if (!tool) {
      throw new Error("route_tables_list_all tool missing");
    }
    const result = await tool.handler({ subscriptionId: SUBSCRIPTION });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({ value: [ROUTE_TABLE_RESOURCE] });
  });

  test("route_tables_get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "forbidden" }, 403));
    const server = createMcpServer(new RouteTableClient({ fetch }));
    const invalid = await server.callTool("route_tables_get", {
      subscriptionId: "",
      resourceGroupName: RESOURCE_GROUP,
      routeTableName: ROUTE_TABLE,
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("route_tables_get", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      routeTableName: ROUTE_TABLE,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("routes_create_or_update forwards the parsed body and unknown tools fail", async () => {
    const route = {
      properties: { addressPrefix: "10.0.3.0/24", nextHopType: "VirtualNetworkGateway" as const },
    };
    const { fetch, calls } = mockFetch(() => json(route));
    const server = createMcpServer(new RouteTableClient({ fetch }));
    const result = await server.callTool("routes_create_or_update", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      routeTableName: ROUTE_TABLE,
      routeName: ROUTE,
      body: route,
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(route);

    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(10);
  });
});
