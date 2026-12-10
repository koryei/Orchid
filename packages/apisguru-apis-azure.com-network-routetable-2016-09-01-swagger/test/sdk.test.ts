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

const ROUTE: Route = {
  id: "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.Network/routeTables/rt/routes/r1",
  name: "r1",
  properties: { addressPrefix: "10.0.0.0/16", nextHopType: "VnetLocal" },
};

const TABLE: RouteTable = {
  id: "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.Network/routeTables/rt",
  location: "westus",
  name: "rt",
  properties: { provisioningState: "Succeeded", routes: [ROUTE] },
};

const TABLE_LIST: RouteTableListResult = { value: [TABLE], nextLink: "https://next" };

const base = { subscriptionId: "sub", resourceGroupName: "rg", routeTableName: "rt" };

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toEqual([
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/routeTables",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeTables",
      "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeTables/{routeTableName}",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeTables/{routeTableName}",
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
  test("routeTablesListAll targets the subscription collection", async () => {
    const { fetch, calls } = mockFetch(() => json(TABLE_LIST));
    const client = new OrchidClient({ fetch });
    const result = await client.routeTablesListAll({ subscriptionId: "sub" });
    expect(result).toEqual(TABLE_LIST);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/subscriptions/sub/providers/Microsoft.Network/routeTables");
    expect(url.searchParams.get("api-version")).toBe("2016-09-01");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("routeTablesList encodes the resource group segment", async () => {
    const { fetch, calls } = mockFetch(() => json(TABLE_LIST));
    const client = createClient({ fetch });
    await client.routeTablesList({ subscriptionId: "sub", resourceGroupName: "my group" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/sub/resourceGroups/my%20group/providers/Microsoft.Network/routeTables"
    );
  });

  test("routeTablesGet sends $expand when provided and the bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json(TABLE));
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    const result = await client.routeTablesGet({ ...base, expand: "subnets" });
    expect(result).toEqual(TABLE);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.Network/routeTables/rt"
    );
    expect(url.searchParams.get("$expand")).toBe("subnets");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
  });

  test("routeTablesCreateOrUpdate issues PUT with a JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json(TABLE, 201));
    const client = new OrchidClient({ fetch });
    const result = await client.routeTablesCreateOrUpdate({ ...base, body: { location: "westus" } });
    expect(result).toEqual(TABLE);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ location: "westus" });
  });

  test("routeTablesDelete issues DELETE and tolerates an empty 204 body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    const result = await client.routeTablesDelete(base);
    expect(result).toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("routesList appends the routes collection segment", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [ROUTE] }));
    const client = new OrchidClient({ fetch });
    await client.routesList(base);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.Network/routeTables/rt/routes"
    );
  });

  test("routesGet and routesDelete address a single route", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json(ROUTE) : new Response(null, { status: 200 })
    );
    const client = new OrchidClient({ fetch });
    const route = await client.routesGet({ ...base, routeName: "r1" });
    expect(route.name).toBe("r1");
    await client.routesDelete({ ...base, routeName: "r1" });
    expect(calls.map((call) => call.method)).toEqual(["GET", "DELETE"]);
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(
      "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.Network/routeTables/rt/routes/r1"
    );
  });

  test("routesCreateOrUpdate serializes the route body", async () => {
    const { fetch, calls } = mockFetch(() => json(ROUTE));
    const client = new OrchidClient({ fetch });
    await client.routesCreateOrUpdate({
      ...base,
      routeName: "r1",
      body: { properties: { addressPrefix: "10.0.0.0/16", nextHopType: "VnetLocal" } },
    });
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      properties: { addressPrefix: "10.0.0.0/16", nextHopType: "VnetLocal" },
    });
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(TABLE)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.routeTablesGet(base)).resolves.toEqual(TABLE);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 503, message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.routeTablesListAll({ subscriptionId: "s" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: 503, message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 4xx errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 404, message: "missing" }, 404));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.routeTablesGet(base)).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.routesList(base)).rejects.toThrow("Malformed JSON response");
  });

  test("rejects missing path parameters and unsupported protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/subscriptions/s/providers/Microsoft.Network/routeTables")).toThrow(
      "Unsupported protocol"
    );
    expect(() => client.routeTablesGet({ ...base, subscriptionId: "" })).toThrow(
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
    await expect(client.routesList(base, { signal: controller.signal })).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(9);
    expect(keys).toContain(
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeTables/{routeTableName}/routes/{routeName}"
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
    expect(createMcpServer(new OrchidClient()).listTools()).toHaveLength(9);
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

  test("routes_get validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ code: 401, message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("routes_get", { subscriptionId: "s" });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("routes_get", { ...base, routeName: "r1" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("route_tables_create_or_update forwards the body", async () => {
    const { fetch, calls } = mockFetch(() => json(TABLE));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const ok = await server.callTool("route_tables_create_or_update", {
      ...base,
      body: { location: "westus", properties: { routes: [ROUTE] } },
    });
    expect(ok.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}").location).toBe("westus");
  });

  test("routes_delete handler deletes and serializes the empty result", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "routes_delete");
    if (!tool) {
      throw new Error("routes_delete tool missing");
    }
    const result = await tool.handler({ ...base, routeName: "r1" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient());
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(unknown.content[0]?.text).toContain("Unknown tool");
  });
});
