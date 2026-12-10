import { describe, expect, test } from "bun:test";
import {
  ApiError,
  NetworkRouteTableClient,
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
const GROUP = "rg1";
const TABLE = "testrt";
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

describe("NetworkRouteTableClient", () => {
  test("routeTablesListAll targets the management host with api-version and auth", async () => {
    const payload = { value: [{ name: TABLE, location: "westus" }], nextLink: "next" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new NetworkRouteTableClient({ fetch, token: "secret-token" });
    const result = await client.routeTablesListAll(SUBSCRIPTION);
    expect(result).toEqual(payload);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(`/subscriptions/${SUBSCRIPTION}/providers/Microsoft.Network/routeTables`);
    expect(url.searchParams.get("api-version")).toBe("2018-04-01");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer secret-token");
  });

  test("routeTablesList scopes to the resource group", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch });
    await client.routeTablesList(SUBSCRIPTION, GROUP);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/resourceGroups/${GROUP}/providers/Microsoft.Network/routeTables`
    );
    expect(url.searchParams.get("api-version")).toBe("2018-04-01");
  });

  test("routeTablesGet forwards $expand and decodes the route table", async () => {
    const table: RouteTable = { id: "tbl-1", name: TABLE, properties: { disableBgpRoutePropagation: true } };
    const { fetch, calls } = mockFetch(() => json(table));
    const client = createClient({ fetch });
    const result = await client.routeTablesGet(SUBSCRIPTION, GROUP, TABLE, { expand: "routes" });
    expect(result).toEqual(table);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/resourceGroups/${GROUP}/providers/Microsoft.Network/routeTables/${TABLE}`
    );
    expect(url.searchParams.get("$expand")).toBe("routes");
  });

  test("routeTablesCreateOrUpdate PUTs a JSON body and routeTablesUpdateTags PATCHes tags", async () => {
    const table: RouteTable = { location: "westus", tags: { tag1: "value1" } };
    const { fetch, calls } = mockFetch(() => json(table, 201));
    const client = createClient({ fetch });
    const created = await client.routeTablesCreateOrUpdate(SUBSCRIPTION, GROUP, TABLE, table);
    expect(created).toEqual(table);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(table);

    await client.routeTablesUpdateTags(SUBSCRIPTION, GROUP, TABLE, { tags: { tag2: "value2" } });
    expect(calls[1]?.method).toBe("PATCH");
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual({ tags: { tag2: "value2" } });
  });

  test("delete operations resolve on 204", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = createClient({ fetch });
    await expect(client.routeTablesDelete(SUBSCRIPTION, GROUP, TABLE)).resolves.toBeUndefined();
    await expect(client.routesDelete(SUBSCRIPTION, GROUP, TABLE, ROUTE)).resolves.toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["DELETE", "DELETE"]);
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/resourceGroups/${GROUP}/providers/Microsoft.Network/routeTables/${TABLE}/routes/${ROUTE}`
    );
  });

  test("routesList and routesGet hit the nested route paths", async () => {
    const route: Route = { name: ROUTE, properties: { nextHopType: "Internet", addressPrefix: "10.0.3.0/24" } };
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ value: [route] }) : json(route)
    );
    const client = createClient({ fetch });
    const list = await client.routesList(SUBSCRIPTION, GROUP, TABLE);
    expect(list.value).toEqual([route]);
    const fetched = await client.routesGet(SUBSCRIPTION, GROUP, TABLE, ROUTE);
    expect(fetched).toEqual(route);
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/resourceGroups/${GROUP}/providers/Microsoft.Network/routeTables/${TABLE}/routes/${ROUTE}`
    );
  });

  test("routesCreateOrUpdate PUTs the route body", async () => {
    const route: Route = { properties: { nextHopType: "VirtualNetworkGateway" } };
    const { fetch, calls } = mockFetch(() => json(route));
    const client = createClient({ fetch });
    const result = await client.routesCreateOrUpdate(SUBSCRIPTION, GROUP, TABLE, ROUTE, route);
    expect(result).toEqual(route);
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(route);
  });

  test("retries 429 honouring Retry-After, then surfaces ApiError when 503 persists", async () => {
    const tables = { value: [{ name: TABLE }] };
    const flaky = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(tables)
    );
    const client = new NetworkRouteTableClient({ fetch: flaky.fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.routeTablesListAll(SUBSCRIPTION)).resolves.toEqual(tables);
    expect(flaky.calls).toHaveLength(2);

    const down = mockFetch(() => json({ message: "down" }, 503));
    const failing = new NetworkRouteTableClient({ fetch: down.fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await failing.routeTablesListAll(SUBSCRIPTION).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(down.calls).toHaveLength(2);
  });

  test("rejects path traversal, CRLF headers, malformed JSON and non-http base URLs", async () => {
    const client = createClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(client.routeTablesGet(SUBSCRIPTION, "..", TABLE)).rejects.toThrow(
      "Path traversal segment rejected"
    );

    const crlf = createClient({ fetch: mockFetch(() => json({})).fetch, token: "bad\r\nInjected: 1" });
    await expect(crlf.routeTablesListAll(SUBSCRIPTION)).rejects.toThrow("Invalid CRLF sequence");

    const malformed = createClient({
      fetch: mockFetch(() => new Response("{not-json")).fetch,
      maxRetries: 0,
    });
    await expect(malformed.routeTablesListAll(SUBSCRIPTION)).rejects.toThrow("Malformed JSON response");

    expect(() => createClient({ baseUrl: "ftp://example.test" }).buildUrl("/providers")).toThrow(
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
    const { fetch } = mockFetch(() => json({ value: [{ name: TABLE }] }));
    const tools = createMcpTools(new NetworkRouteTableClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "route_tables_list_all");
    if (!tool) {
      throw new Error("route_tables_list_all tool missing");
    }
    const result = await tool.handler({ subscriptionId: SUBSCRIPTION });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify({ value: [{ name: TABLE }] }));
  });

  test("route_tables_get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "forbidden" }, 403));
    const server = createMcpServer(new NetworkRouteTableClient({ fetch }));
    const invalid = await server.callTool("route_tables_get", { subscriptionId: "", routeTableName: TABLE });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("route_tables_get", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: GROUP,
      routeTableName: TABLE,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("routes_create_or_update forwards the parsed body and unknown tools fail", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: ROUTE }));
    const server = createMcpServer(new NetworkRouteTableClient({ fetch }));
    const result = await server.callTool("routes_create_or_update", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: GROUP,
      routeTableName: TABLE,
      routeName: ROUTE,
      body: { properties: { nextHopType: "None" } },
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ properties: { nextHopType: "None" } });

    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(10);
  });
});
