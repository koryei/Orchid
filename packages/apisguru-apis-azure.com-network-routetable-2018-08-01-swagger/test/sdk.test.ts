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
  body: string | null;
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
      body: typeof init?.body === "string" ? init.body : null,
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
  type: "Microsoft.Network/routeTables",
  properties: { provisioningState: "Succeeded", routes: [] },
};

const ROUTE_TABLE_LIST: RouteTableListResult = { value: [ROUTE_TABLE] };

const ROUTE: Route = {
  id: "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.Network/routeTables/testrt/routes/route1",
  name: "route1",
  properties: { addressPrefix: "10.0.3.0/24", nextHopType: "Internet", provisioningState: "Succeeded" },
};

const ROUTE_TABLE_PATH =
  "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.Network/routeTables/testrt";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation with an operationId", () => {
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
    expect(SDK_ENDPOINTS).toHaveLength(10);
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("routeTablesListAll hits the subscription path with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json(ROUTE_TABLE_LIST));
    const client = new OrchidClient({ fetch });
    const result = await client.routeTablesListAll({ subscriptionId: "subid" });
    expect(result).toEqual(ROUTE_TABLE_LIST);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/subscriptions/subid/providers/Microsoft.Network/routeTables");
    expect(url.searchParams.get("api-version")).toBe("2018-08-01");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("routeTablesList interpolates and encodes the resource group", async () => {
    const { fetch, calls } = mockFetch(() => json(ROUTE_TABLE_LIST));
    const client = createClient({ fetch });
    const result = await client.routeTablesList({ subscriptionId: "subid", resourceGroupName: "rg 1" });
    expect(result).toEqual(ROUTE_TABLE_LIST);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/subid/resourceGroups/rg%201/providers/Microsoft.Network/routeTables"
    );
  });

  test("routeTablesGet sends $expand and the bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json(ROUTE_TABLE));
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    const result = await client.routeTablesGet({
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      routeTableName: "testrt",
      expand: "subnets",
    });
    expect(result).toEqual(ROUTE_TABLE);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(ROUTE_TABLE_PATH);
    expect(url.searchParams.get("$expand")).toBe("subnets");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
  });

  test("routeTablesCreateOrUpdate issues PUT with a JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json(ROUTE_TABLE, 201));
    const client = new OrchidClient({ fetch });
    const result = await client.routeTablesCreateOrUpdate({
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      routeTableName: "testrt",
      body: { location: "westus", properties: { disableBgpRoutePropagation: true } },
    });
    expect(result.name).toBe("testrt");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      location: "westus",
      properties: { disableBgpRoutePropagation: true },
    });
  });

  test("routeTablesUpdateTags issues PATCH with the tags object", async () => {
    const tagged: RouteTable = { ...ROUTE_TABLE, tags: { tag1: "value1" } };
    const { fetch, calls } = mockFetch(() => json(tagged));
    const client = new OrchidClient({ fetch });
    const result = await client.routeTablesUpdateTags({
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      routeTableName: "testrt",
      body: { tags: { tag1: "value1" } },
    });
    expect(result.tags).toEqual({ tag1: "value1" });
    expect(calls[0]?.method).toBe("PATCH");
  });

  test("routeTablesDelete tolerates an empty 204 body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    const result = await client.routeTablesDelete({
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      routeTableName: "testrt",
    });
    expect(result).toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("routesList and routesGet target the nested routes path", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/route1") ? json(ROUTE) : json({ value: [ROUTE] })
    );
    const client = new OrchidClient({ fetch });
    const list = await client.routesList({
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      routeTableName: "testrt",
    });
    expect(list.value).toHaveLength(1);
    const single = await client.routesGet({
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      routeTableName: "testrt",
      routeName: "route1",
    });
    expect(single).toEqual(ROUTE);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${ROUTE_TABLE_PATH}/routes`);
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(`${ROUTE_TABLE_PATH}/routes/route1`);
  });

  test("routesCreateOrUpdate puts and routesDelete deletes", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json(ROUTE, 201) : new Response(null, { status: 204 })
    );
    const client = new OrchidClient({ fetch });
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
    expect(calls.map((call) => call.method)).toEqual(["PUT", "DELETE"]);
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(ROUTE_TABLE)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(
      client.routeTablesGet({ subscriptionId: "subid", resourceGroupName: "rg1", routeTableName: "testrt" })
    ).resolves.toEqual(ROUTE_TABLE);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 503, message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .routeTablesListAll({ subscriptionId: "subid" })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: 503, message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 4xx errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 404, message: "not found" }, 404));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.routeTablesListAll({ subscriptionId: "subid" })).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.routeTablesListAll({ subscriptionId: "subid" })).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("rejects missing path parameters and unsupported protocols", () => {
    expect(() =>
      new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/subscriptions/x/providers")
    ).toThrow("Unsupported protocol");
    expect(() =>
      new OrchidClient().routeTablesList({ subscriptionId: "subid", resourceGroupName: "" })
    ).toThrow("Missing required path parameter");
  });

  test("rejects CRLF injection in configured and bearer headers", async () => {
    const { fetch } = mockFetch(() => json(ROUTE_TABLE));
    const injected = new OrchidClient({ fetch, headers: { "X-Bad": "value\r\nX-Evil: 1" }, maxRetries: 0 });
    await expect(injected.routeTablesListAll({ subscriptionId: "subid" })).rejects.toThrow(
      "Invalid CRLF sequence"
    );
    const tokenInjected = new OrchidClient({ fetch, accessToken: "tok\nen", maxRetries: 0 });
    await expect(tokenInjected.routeTablesListAll({ subscriptionId: "subid" })).rejects.toThrow(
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
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.routeTablesListAll({ subscriptionId: "subid" }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(10);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toContain("GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/routeTables");
    expect(keys).toContain(
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeTables/{routeTableName}/routes/{routeName}"
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("route_tables_list handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(ROUTE_TABLE_LIST));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "route_tables_list");
    if (!tool) {
      throw new Error("route_tables_list tool missing");
    }
    const result = await tool.handler({ subscriptionId: "subid", resourceGroupName: "rg1" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(ROUTE_TABLE_LIST));
    expect(calls[0]?.method).toBe("GET");
  });

  test("route_tables_get validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ code: 401, message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("route_tables_get", { subscriptionId: "subid" });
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

  test("routes_create_or_update serializes the created route and unknown tools error", async () => {
    const { fetch, calls } = mockFetch(() => json(ROUTE, 201));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const ok = await server.callTool("routes_create_or_update", {
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      routeTableName: "testrt",
      routeName: "route1",
      body: ROUTE,
    });
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe(JSON.stringify(ROUTE));
    expect(calls[0]?.method).toBe("PUT");
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(10);
  });

  test("route_tables_delete handler deletes and serializes the empty result", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "route_tables_delete");
    if (!tool) {
      throw new Error("route_tables_delete tool missing");
    }
    const result = await tool.handler({
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      routeTableName: "testrt",
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
    expect(calls[0]?.method).toBe("DELETE");
  });
});
