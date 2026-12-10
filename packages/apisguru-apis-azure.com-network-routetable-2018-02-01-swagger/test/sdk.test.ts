import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type Route,
  type RouteTable,
  type RouteTableListResult,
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

const TABLE: RouteTable = {
  id: "/subscriptions/sub/resourceGroups/rg1/providers/Microsoft.Network/routeTables/testrt",
  location: "westus",
  name: "testrt",
  properties: { disableBgpRoutePropagation: false, provisioningState: "Succeeded", routes: [] },
  type: "Microsoft.Network/routeTables",
};

const ROUTE: Route = {
  id: `${TABLE.id}/routes/route1`,
  name: "route1",
  properties: { addressPrefix: "10.0.3.0/24", nextHopType: "VirtualNetworkGateway", provisioningState: "Succeeded" },
};

const TABLE_LIST: RouteTableListResult = { value: [TABLE] };

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toEqual([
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
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("routeTablesListAll hits the subscription path with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json(TABLE_LIST));
    const client = new OrchidClient({ fetch });
    const result = await client.routeTablesListAll({ subscriptionId: "sub" });
    expect(result).toEqual(TABLE_LIST);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/subscriptions/sub/providers/Microsoft.Network/routeTables");
    expect(url.searchParams.get("api-version")).toBe("2018-02-01");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("routeTablesList interpolates and encodes the resource group", async () => {
    const { fetch, calls } = mockFetch(() => json(TABLE_LIST));
    const client = createClient({ fetch });
    await client.routeTablesList({ subscriptionId: "sub", resourceGroupName: "rg 1" });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub/resourceGroups/rg%201/providers/Microsoft.Network/routeTables"
    );
  });

  test("routeTablesGet sends $expand and the bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json(TABLE));
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    const result = await client.routeTablesGet({
      subscriptionId: "sub",
      resourceGroupName: "rg1",
      routeTableName: "testrt",
      expand: "subnets",
    });
    expect(result).toEqual(TABLE);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("$expand")).toBe("subnets");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
  });

  test("routeTablesCreateOrUpdate issues PUT with a JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json(TABLE, 201));
    const client = new OrchidClient({ fetch });
    const result = await client.routeTablesCreateOrUpdate(
      { subscriptionId: "sub", resourceGroupName: "rg1", routeTableName: "testrt" },
      { location: "westus" }
    );
    expect(result.name).toBe("testrt");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ location: "westus" });
  });

  test("routeTablesUpdateTags issues PATCH with tags", async () => {
    const tagged: RouteTable = { ...TABLE, tags: { tag1: "value1" } };
    const { fetch, calls } = mockFetch(() => json(tagged));
    const client = new OrchidClient({ fetch });
    const result = await client.routeTablesUpdateTags(
      { subscriptionId: "sub", resourceGroupName: "rg1", routeTableName: "testrt" },
      { tags: { tag1: "value1" } }
    );
    expect(result.tags).toEqual({ tag1: "value1" });
    expect(calls[0]?.method).toBe("PATCH");
  });

  test("routeTablesDelete issues DELETE and tolerates an empty 204 body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    const result = await client.routeTablesDelete({
      subscriptionId: "sub",
      resourceGroupName: "rg1",
      routeTableName: "testrt",
    });
    expect(result).toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("routesList and routesGet target the nested routes paths", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/routes") ? json({ value: [ROUTE] }) : json(ROUTE)
    );
    const client = new OrchidClient({ fetch });
    const list = await client.routesList({
      subscriptionId: "sub",
      resourceGroupName: "rg1",
      routeTableName: "testrt",
    });
    expect(list.value?.[0]?.name).toBe("route1");
    const route = await client.routesGet({
      subscriptionId: "sub",
      resourceGroupName: "rg1",
      routeTableName: "testrt",
      routeName: "route1",
    });
    expect(route.properties?.nextHopType).toBe("VirtualNetworkGateway");
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(
      "/subscriptions/sub/resourceGroups/rg1/providers/Microsoft.Network/routeTables/testrt/routes/route1"
    );
  });

  test("routesCreateOrUpdate and routesDelete use PUT and DELETE", async () => {
    const { fetch, calls } = mockFetch(() => json(ROUTE));
    const client = new OrchidClient({ fetch });
    const params = {
      subscriptionId: "sub",
      resourceGroupName: "rg1",
      routeTableName: "testrt",
      routeName: "route1",
    };
    await client.routesCreateOrUpdate(params, { properties: { nextHopType: "None" } });
    expect(calls[0]?.method).toBe("PUT");
    const { fetch: fetch2, calls: calls2 } = mockFetch(() => new Response(null, { status: 200 }));
    await new OrchidClient({ fetch: fetch2 }).routesDelete(params);
    expect(calls2[0]?.method).toBe("DELETE");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(TABLE)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(
      client.routeTablesGet({ subscriptionId: "s", resourceGroupName: "rg", routeTableName: "t" })
    ).resolves.toEqual(TABLE);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 503, message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .routeTablesListAll({ subscriptionId: "s" })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: 503, message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 4xx errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 400, message: "bad request" }, 400));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.routeTablesListAll({ subscriptionId: "s" })).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.routeTablesListAll({ subscriptionId: "s" })).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("rejects missing path parameters and unsupported protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/subscriptions/s/providers/Microsoft.Network/routeTables")).toThrow(
      "Unsupported protocol"
    );
    expect(() => client.routeTablesListAll({ subscriptionId: "" })).toThrow(
      "Missing required path parameter"
    );
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.routeTablesListAll({ subscriptionId: "s" }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(10);
    expect(new Set(keys).size).toBe(10);
    expect(keys).toContain("PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeTables/{routeTableName}");
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("route_tables_list_all handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(TABLE_LIST));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "route_tables_list_all");
    if (!tool) {
      throw new Error("route_tables_list_all tool missing");
    }
    const result = await tool.handler({ subscriptionId: "sub" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(TABLE_LIST));
  });

  test("route_tables_get validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ code: 401, message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("route_tables_get", { subscriptionId: "s" });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("route_tables_get", {
      subscriptionId: "s",
      resourceGroupName: "rg",
      routeTableName: "t",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("route_tables_create_or_update passes the body through", async () => {
    const { fetch, calls } = mockFetch(() => json(TABLE));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const ok = await server.callTool("route_tables_create_or_update", {
      subscriptionId: "sub",
      resourceGroupName: "rg1",
      routeTableName: "testrt",
      body: { location: "westus", properties: { disableBgpRoutePropagation: true } },
    });
    expect(ok.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}").location).toBe("westus");
    const badBody = await server.callTool("route_tables_create_or_update", {
      subscriptionId: "sub",
      resourceGroupName: "rg1",
      routeTableName: "testrt",
      body: { properties: { routes: [{ properties: {} }] } },
    });
    expect(badBody.isError).toBe(true);
    expect(server.listTools()).toHaveLength(10);
  });

  test("routes_delete handler deletes and serializes the empty result", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "routes_delete");
    if (!tool) {
      throw new Error("routes_delete tool missing");
    }
    const result = await tool.handler({
      subscriptionId: "sub",
      resourceGroupName: "rg1",
      routeTableName: "testrt",
      routeName: "route1",
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient());
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(unknown.content[0]?.text).toBe("Unknown tool: does_not_exist");
  });
});
