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

const ROUTE_TABLE: RouteTable = {
  id: "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.Network/routeTables/testrt",
  location: "westus",
  name: "testrt",
  properties: {
    disableBgpRoutePropagation: false,
    provisioningState: "Succeeded",
    routes: [],
  },
  type: "Microsoft.Network/routeTables",
};

const ROUTE: Route = {
  id: "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.Network/routeTables/testrt/routes/route1",
  name: "route1",
  properties: { addressPrefix: "10.0.3.0/24", nextHopType: "Internet", provisioningState: "Succeeded" },
};

const TABLE_LIST = { value: [ROUTE_TABLE] };
const ROUTE_LIST = { value: [ROUTE] };

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toHaveLength(10);
    expect(new Set(keys).size).toBe(10);
    expect(keys).toContain("GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/routeTables");
    expect(keys).toContain(
      "PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeTables/{routeTableName}"
    );
    expect(keys).toContain(
      "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeTables/{routeTableName}/routes/{routeName}"
    );
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("RouteTableClient", () => {
  test("routeTablesListAll hits the subscription path with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json(TABLE_LIST));
    const client = new RouteTableClient({ fetch });
    const result = await client.routeTablesListAll({ subscriptionId: "subid" });
    expect(result).toEqual(TABLE_LIST);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/subscriptions/subid/providers/Microsoft.Network/routeTables");
    expect(url.searchParams.get("api-version")).toBe("2019-07-01");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("routeTablesList encodes resource group segments", async () => {
    const { fetch, calls } = mockFetch(() => json(TABLE_LIST));
    const client = createClient({ fetch });
    await client.routeTablesList({ subscriptionId: "subid", resourceGroupName: "rg 1" });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/subid/resourceGroups/rg%201/providers/Microsoft.Network/routeTables"
    );
  });

  test("routeTablesGet forwards $expand and the bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json(ROUTE_TABLE));
    const client = new RouteTableClient({ fetch, accessToken: "token-value" });
    const result = await client.routeTablesGet({
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      routeTableName: "testrt",
      expand: "routes",
    });
    expect(result).toEqual(ROUTE_TABLE);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.pathname).toBe(
      "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.Network/routeTables/testrt"
    );
    expect(url.searchParams.get("$expand")).toBe("routes");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
  });

  test("routeTablesCreateOrUpdate issues PUT with a JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json(ROUTE_TABLE, 201));
    const client = new RouteTableClient({ fetch });
    const result = await client.routeTablesCreateOrUpdate({
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      routeTableName: "testrt",
      body: ROUTE_TABLE,
    });
    expect(result.name).toBe("testrt");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(ROUTE_TABLE);
  });

  test("routeTablesUpdateTags issues PATCH with the tags payload", async () => {
    const tagged: RouteTable = { ...ROUTE_TABLE, tags: { tag1: "value1" } };
    const { fetch, calls } = mockFetch(() => json(tagged));
    const client = new RouteTableClient({ fetch });
    const result = await client.routeTablesUpdateTags({
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      routeTableName: "testrt",
      body: { tags: { tag1: "value1" } },
    });
    expect(result.tags).toEqual({ tag1: "value1" });
    expect(calls[0]?.method).toBe("PATCH");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ tags: { tag1: "value1" } });
  });

  test("routeTablesDelete issues DELETE and tolerates an empty 204 body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new RouteTableClient({ fetch });
    const result = await client.routeTablesDelete({
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      routeTableName: "testrt",
    });
    expect(result).toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("routesList and routesGet target the routes collection", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json(ROUTE_LIST) : json(ROUTE)
    );
    const client = new RouteTableClient({ fetch });
    await client.routesList({ subscriptionId: "subid", resourceGroupName: "rg1", routeTableName: "testrt" });
    await client.routesGet({
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      routeTableName: "testrt",
      routeName: "route1",
    });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.Network/routeTables/testrt/routes"
    );
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(
      "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.Network/routeTables/testrt/routes/route1"
    );
  });

  test("routesCreateOrUpdate puts and routesDelete deletes", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json(ROUTE, 201) : new Response(null, { status: 200 })
    );
    const client = new RouteTableClient({ fetch });
    const created = await client.routesCreateOrUpdate({
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      routeTableName: "testrt",
      routeName: "route1",
      body: ROUTE,
    });
    expect(created.name).toBe("route1");
    const deleted = await client.routesDelete({
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      routeTableName: "testrt",
      routeName: "route1",
    });
    expect(deleted).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[1]?.method).toBe("DELETE");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(ROUTE)
    );
    const client = new RouteTableClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(
      client.routesGet({
        subscriptionId: "subid",
        resourceGroupName: "rg1",
        routeTableName: "testrt",
        routeName: "route1",
      })
    ).resolves.toEqual(ROUTE);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 503, message: "down" }, 503));
    const client = new RouteTableClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.routeTablesListAll({ subscriptionId: "subid" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: 503, message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 4xx errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 404, message: "not found" }, 404));
    const client = new RouteTableClient({ fetch, maxRetries: 3 });
    await expect(
      client.routeTablesGet({ subscriptionId: "subid", resourceGroupName: "rg1", routeTableName: "x" })
    ).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new RouteTableClient({ fetch, maxRetries: 0 });
    await expect(client.routeTablesListAll({ subscriptionId: "subid" })).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("rejects missing path parameters, unsupported protocols and CRLF headers", async () => {
    const ftp = new RouteTableClient({ baseUrl: "ftp://example.test" });
    expect(() => ftp.buildUrl("/subscriptions/x/providers/Microsoft.Network/routeTables")).toThrow(
      "Unsupported protocol"
    );
    const client = new RouteTableClient();
    await expect(client.routeTablesList({ subscriptionId: "", resourceGroupName: "rg1" })).rejects.toThrow(
      "Missing required path parameter"
    );
    const { fetch } = mockFetch(() => json(TABLE_LIST));
    const injectable = new RouteTableClient({ fetch, headers: { "X-Test": "a\r\nInjected: 1" } });
    await expect(injectable.routeTablesListAll({ subscriptionId: "subid" })).rejects.toThrow(
      "Invalid CRLF sequence"
    );
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new RouteTableClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.routeTablesListAll({ subscriptionId: "subid" }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(10);
    expect(new Set(keys).size).toBe(10);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("route_tables_list_all handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(TABLE_LIST));
    const tools = createMcpTools(new RouteTableClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "route_tables_list_all");
    if (!tool) {
      throw new Error("route_tables_list_all tool missing");
    }
    const result = await tool.handler({ subscriptionId: "subid" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(TABLE_LIST));
  });

  test("route_tables_get validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ code: 401, message: "unauthorized" }, 401));
    const server = createMcpServer(new RouteTableClient({ fetch }));
    const invalid = await server.callTool("route_tables_get", { subscriptionId: "s" });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("route_tables_get", {
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      routeTableName: "testrt",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("route_tables_create_or_update sends the parsed body", async () => {
    const { fetch, calls } = mockFetch(() => json(ROUTE_TABLE, 201));
    const tools = createMcpTools(new RouteTableClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "route_tables_create_or_update");
    if (!tool) {
      throw new Error("route_tables_create_or_update tool missing");
    }
    const result = await tool.handler({
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      routeTableName: "testrt",
      body: { location: "westus", properties: { disableBgpRoutePropagation: true } },
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      location: "westus",
      properties: { disableBgpRoutePropagation: true },
    });
  });

  test("route_tables_update_tags patches tags and lists all tools", async () => {
    const { fetch, calls } = mockFetch(() => json({ ...ROUTE_TABLE, tags: { env: "test" } }));
    const server = createMcpServer(new RouteTableClient({ fetch }));
    const ok = await server.callTool("route_tables_update_tags", {
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      routeTableName: "testrt",
      body: { tags: { env: "test" } },
    });
    expect(ok.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PATCH");
    expect(server.listTools()).toHaveLength(10);
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
  });

  test("routes_delete handler deletes and serializes the empty result", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const tools = createMcpTools(new RouteTableClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "routes_delete");
    if (!tool) {
      throw new Error("routes_delete tool missing");
    }
    const result = await tool.handler({
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      routeTableName: "testrt",
      routeName: "route1",
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
    expect(calls[0]?.method).toBe("DELETE");
  });
});
