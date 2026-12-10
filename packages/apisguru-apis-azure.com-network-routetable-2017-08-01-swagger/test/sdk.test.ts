import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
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
  body: string | null;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    const body = typeof init?.body === "string" ? init.body : null;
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

const ROUTE_TABLE: RouteTable = {
  id: "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.Network/routeTables/testrt",
  location: "westus",
  name: "testrt",
  type: "Microsoft.Network/routeTables",
  properties: { provisioningState: "Succeeded", routes: [] },
};

const ROUTE: Route = {
  id: "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.Network/routeTables/testrt/routes/route1",
  name: "route1",
  properties: {
    addressPrefix: "10.0.3.0/24",
    nextHopType: "VirtualNetworkGateway",
    provisioningState: "Succeeded",
  },
};

const TABLE_BASE =
  "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.Network/routeTables";

const MANIFEST_BASE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeTables";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toHaveLength(9);
    expect(new Set(keys).size).toBe(9);
    expect(keys).toContain("GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/routeTables");
    expect(keys).toContain(`GET ${MANIFEST_BASE}`);
    expect(keys).toContain(`DELETE ${MANIFEST_BASE}/{routeTableName}`);
    expect(keys).toContain(`GET ${MANIFEST_BASE}/{routeTableName}`);
    expect(keys).toContain(`PUT ${MANIFEST_BASE}/{routeTableName}`);
    expect(keys).toContain(`GET ${MANIFEST_BASE}/{routeTableName}/routes`);
    expect(keys).toContain(`DELETE ${MANIFEST_BASE}/{routeTableName}/routes/{routeName}`);
    expect(keys).toContain(`GET ${MANIFEST_BASE}/{routeTableName}/routes/{routeName}`);
    expect(keys).toContain(`PUT ${MANIFEST_BASE}/{routeTableName}/routes/{routeName}`);
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("routeTablesListAll hits the subscription path with api-version", async () => {
    const payload = { value: [ROUTE_TABLE] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.routeTablesListAll({ subscriptionId: "subid" });
    expect(result).toEqual(payload);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/subscriptions/subid/providers/Microsoft.Network/routeTables");
    expect(url.searchParams.get("api-version")).toBe("2017-08-01");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("routeTablesList and routeTablesGet interpolate and encode path params", async () => {
    const { fetch, calls } = mockFetch(() => json(ROUTE_TABLE));
    const client = createClient({ fetch });
    await client.routeTablesList({ subscriptionId: "sub id", resourceGroupName: "rg/1" });
    await client.routeTablesGet({
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      routeTableName: "testrt",
      expand: "routes",
    });
    const first = new URL(calls[0]?.url ?? "");
    expect(first.pathname).toBe(
      "/subscriptions/sub%20id/resourceGroups/rg%2F1/providers/Microsoft.Network/routeTables"
    );
    const second = new URL(calls[1]?.url ?? "");
    expect(second.pathname).toBe(`${TABLE_BASE}/testrt`);
    expect(second.searchParams.get("$expand")).toBe("routes");
  });

  test("routeTablesCreateOrUpdate sends a JSON PUT body and bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json(ROUTE_TABLE, 201));
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    const result = await client.routeTablesCreateOrUpdate({
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      routeTableName: "testrt",
      body: { location: "westus", tags: { env: "test" } },
    });
    expect(result.name).toBe("testrt");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ location: "westus", tags: { env: "test" } });
  });

  test("routeTablesDelete and routesDelete tolerate empty 202/204 bodies", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? new Response(null, { status: 202 }) : new Response(null, { status: 204 })
    );
    const client = new OrchidClient({ fetch });
    const del = await client.routeTablesDelete({
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      routeTableName: "testrt",
    });
    const delRoute = await client.routesDelete({
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      routeTableName: "testrt",
      routeName: "route1",
    });
    expect(del).toBeUndefined();
    expect(delRoute).toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(`${TABLE_BASE}/testrt/routes/route1`);
  });

  test("routesList, routesGet and routesCreateOrUpdate hit the routes collection", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ value: [ROUTE] }) : json(ROUTE, call === 3 ? 201 : 200)
    );
    const client = new OrchidClient({ fetch });
    const base = { subscriptionId: "subid", resourceGroupName: "rg1", routeTableName: "testrt" };
    const list = await client.routesList(base);
    const got = await client.routesGet({ ...base, routeName: "route1" });
    const created = await client.routesCreateOrUpdate({
      ...base,
      routeName: "route1",
      body: { properties: { addressPrefix: "10.0.3.0/24", nextHopType: "Internet" } },
    });
    expect(list.value?.[0]?.name).toBe("route1");
    expect(got.properties?.nextHopType).toBe("VirtualNetworkGateway");
    expect(created.name).toBe("route1");
    expect(calls.map((call) => call.method)).toEqual(["GET", "GET", "PUT"]);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${TABLE_BASE}/testrt/routes`);
    expect(JSON.parse(calls[2]?.body ?? "{}").properties.nextHopType).toBe("Internet");
  });

  test("retries 429 honouring Retry-After, and 503 surfaces ApiError when exhausted", async () => {
    const flaky = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(ROUTE_TABLE)
    );
    const client = new OrchidClient({ fetch: flaky.fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(
      client.routeTablesGet({ subscriptionId: "subid", resourceGroupName: "rg1", routeTableName: "testrt" })
    ).resolves.toEqual(ROUTE_TABLE);
    expect(flaky.calls).toHaveLength(2);

    const down = mockFetch(() => json({ code: 503, message: "down" }, 503));
    const failing = new OrchidClient({ fetch: down.fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await failing
      .routeTablesListAll({ subscriptionId: "subid" })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: 503, message: "down" });
    }
    expect(down.calls).toHaveLength(2);
  });

  test("does not retry 4xx and rejects malformed JSON on success", async () => {
    const bad = mockFetch(() => json({ code: 404, message: "not found" }, 404));
    const client = new OrchidClient({ fetch: bad.fetch, maxRetries: 3 });
    await expect(client.routeTablesListAll({ subscriptionId: "subid" })).rejects.toThrow("HTTP 404");
    expect(bad.calls).toHaveLength(1);

    const malformed = mockFetch(() => new Response("{not-json", { status: 200 }));
    const lenient = new OrchidClient({ fetch: malformed.fetch, maxRetries: 0 });
    await expect(lenient.routeTablesListAll({ subscriptionId: "subid" })).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("guards path parameters, SSRF origins and caller aborts", async () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/subscriptions/x")).toThrow("Unsupported protocol");
    expect(() => client.routeTablesList({ subscriptionId: "", resourceGroupName: "rg1" })).toThrow(
      "Missing required path parameter"
    );

    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const aborting = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      aborting.routeTablesListAll({ subscriptionId: "subid" }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(9);
    expect(new Set(keys).size).toBe(9);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
    const server = createMcpServer(new OrchidClient());
    expect(server.name).toBe("apisguru-apis-azure.com-network-routetable-2017-08-01-swagger");
    expect(server.listTools()).toHaveLength(9);
  });

  test("route_tables_list_all handler executes the SDK call and serializes JSON", async () => {
    const payload = { value: [ROUTE_TABLE] };
    const { fetch } = mockFetch(() => json(payload));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "route_tables_list_all");
    if (!tool) {
      throw new Error("route_tables_list_all tool missing");
    }
    const result = await tool.handler({ subscriptionId: "subid" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(payload));
  });

  test("route_tables_create_or_update validates input and reports HTTP failures", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 401, message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("route_tables_create_or_update", { subscriptionId: "s" });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");

    const failure = await server.callTool("route_tables_create_or_update", {
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      routeTableName: "testrt",
      body: { location: "westus" },
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
    expect(calls[0]?.method).toBe("PUT");
  });

  test("routes_get returns serialized data and unknown tools error", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json(ROUTE)).fetch }));
    const ok = await server.callTool("routes_get", {
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      routeTableName: "testrt",
      routeName: "route1",
    });
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe(JSON.stringify(ROUTE));

    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
  });

  test("routes_delete handler deletes and serializes the empty result", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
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
