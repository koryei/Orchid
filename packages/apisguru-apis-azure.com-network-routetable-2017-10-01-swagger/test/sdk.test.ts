import { describe, expect, test } from "bun:test";
import {
  ApiError,
  RouteTableClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type Route,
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
  test("listAllRouteTables targets the management host with api-version and decodes JSON", async () => {
    const payload = {
      value: [{ id: "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.Network/routeTables/testrt" }],
      nextLink: "next",
    };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new RouteTableClient({ fetch, token: "secret-token" });
    const result = await client.listAllRouteTables(SUBSCRIPTION);
    expect(result).toEqual(payload);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(`/subscriptions/${SUBSCRIPTION}/providers/Microsoft.Network/routeTables`);
    expect(url.searchParams.get("api-version")).toBe("2017-10-01");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer secret-token");
  });

  test("listRouteTables and getRouteTable address nested resource-group paths", async () => {
    const table: RouteTable = { name: ROUTE_TABLE, location: "westus", properties: { routes: [] } };
    const { fetch, calls } = mockFetch(() => json({ value: [table] }));
    const client = createClient({ fetch });
    await client.listRouteTables(SUBSCRIPTION, RESOURCE_GROUP);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Network/routeTables`
    );

    const single = mockFetch(() => json(table));
    const getter = createClient({ fetch: single.fetch });
    const fetched = await getter.getRouteTable(SUBSCRIPTION, RESOURCE_GROUP, ROUTE_TABLE, {
      expand: "subnets",
    });
    expect(fetched).toEqual(table);
    const url = new URL(single.calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Network/routeTables/${ROUTE_TABLE}`
    );
    expect(url.searchParams.get("$expand")).toBe("subnets");
    expect(url.searchParams.get("api-version")).toBe("2017-10-01");
  });

  test("createOrUpdateRouteTable and updateRouteTableTags send JSON bodies", async () => {
    const body: RouteTable = { location: "westus", tags: { tag1: "value1" } };
    const { fetch, calls } = mockFetch(() => json(body));
    const client = createClient({ fetch });
    const created = await client.createOrUpdateRouteTable(
      SUBSCRIPTION,
      RESOURCE_GROUP,
      ROUTE_TABLE,
      body
    );
    expect(created).toEqual(body);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);

    const patched = await client.updateRouteTableTags(SUBSCRIPTION, RESOURCE_GROUP, ROUTE_TABLE, {
      tags: { tag2: "value2" },
    });
    expect(patched).toEqual(body);
    expect(calls[1]?.method).toBe("PATCH");
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual({ tags: { tag2: "value2" } });
  });

  test("route operations hit the routes collection and item paths", async () => {
    const route: Route = {
      name: ROUTE,
      properties: { addressPrefix: "10.0.3.0/24", nextHopType: "VirtualNetworkGateway" },
    };
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ value: [route] }) : json(route)
    );
    const client = createClient({ fetch });
    const listed = await client.listRoutes(SUBSCRIPTION, RESOURCE_GROUP, ROUTE_TABLE);
    expect(listed.value).toEqual([route]);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Network/routeTables/${ROUTE_TABLE}/routes`
    );

    const got = await client.getRoute(SUBSCRIPTION, RESOURCE_GROUP, ROUTE_TABLE, ROUTE);
    expect(got).toEqual(route);
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Network/routeTables/${ROUTE_TABLE}/routes/${ROUTE}`
    );

    await client.createOrUpdateRoute(SUBSCRIPTION, RESOURCE_GROUP, ROUTE_TABLE, ROUTE, route);
    expect(calls[2]?.method).toBe("PUT");
    expect(JSON.parse(calls[2]?.body ?? "{}")).toEqual(route);
  });

  test("deleteRouteTable and deleteRoute resolve on 202 and 204 responses", async () => {
    const { fetch, calls } = mockFetch(
      (_url, _init, call) =>
        new Response(call === 1 ? "" : null, { status: call === 1 ? 202 : 204 })
    );
    const client = createClient({ fetch });
    await expect(
      client.deleteRouteTable(SUBSCRIPTION, RESOURCE_GROUP, ROUTE_TABLE)
    ).resolves.toBeUndefined();
    await expect(
      client.deleteRoute(SUBSCRIPTION, RESOURCE_GROUP, ROUTE_TABLE, ROUTE)
    ).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[1]?.method).toBe("DELETE");
  });

  test("retries 429 honouring Retry-After, then surfaces ApiError when 503 persists", async () => {
    const tables = { value: [{ name: ROUTE_TABLE }] };
    const flaky = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(tables)
    );
    const client = new RouteTableClient({ fetch: flaky.fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listAllRouteTables(SUBSCRIPTION)).resolves.toEqual(tables);
    expect(flaky.calls).toHaveLength(2);

    const down = mockFetch(() => json({ message: "down" }, 503));
    const failing = new RouteTableClient({ fetch: down.fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await failing.listAllRouteTables(SUBSCRIPTION).catch((err: unknown) => err);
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
      traversal.getRouteTable(SUBSCRIPTION, RESOURCE_GROUP, "../secrets")
    ).rejects.toThrow("Path traversal segment rejected");

    const malformed = new RouteTableClient({
      fetch: mockFetch(() => new Response("{not-json")).fetch,
      maxRetries: 0,
    });
    await expect(malformed.listAllRouteTables(SUBSCRIPTION)).rejects.toThrow(
      "Malformed JSON response"
    );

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
    const { fetch } = mockFetch(() => json({ value: [{ name: "testrt" }] }));
    const tools = createMcpTools(new RouteTableClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "route_tables_list_all");
    if (!tool) {
      throw new Error("route_tables_list_all tool missing");
    }
    const result = await tool.handler({ subscriptionId: SUBSCRIPTION });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"value\":[{\"name\":\"testrt\"}]}");
  });

  test("routes_get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "forbidden" }, 403));
    const server = createMcpServer(new RouteTableClient({ fetch }));
    const invalid = await server.callTool("routes_get", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      routeTableName: ROUTE_TABLE,
      routeName: "",
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("routes_get", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      routeTableName: ROUTE_TABLE,
      routeName: ROUTE,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("route_tables_create_or_update forwards the parsed body and unknown tools fail", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: ROUTE_TABLE }));
    const server = createMcpServer(new RouteTableClient({ fetch }));
    const result = await server.callTool("route_tables_create_or_update", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      routeTableName: ROUTE_TABLE,
      body: { location: "westus", properties: { disableBgpRoutePropagation: true } },
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      location: "westus",
      properties: { disableBgpRoutePropagation: true },
    });

    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(10);
  });
});
