import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike, type Route } from "../src/client";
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

const tableScope = {
  subscriptionId: "subid",
  resourceGroupName: "rg1",
  routeTableName: "testrt",
};

const scope = { ...tableScope, routeName: "route1" };

const sampleRoute: Route = {
  name: "route1",
  properties: { addressPrefix: "10.0.3.0/24", nextHopType: "Internet" },
};

const ROUTE_TABLE_ITEM =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeTables/{routeTableName}";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS).toHaveLength(10);
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/routeTables",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeTables",
      `DELETE ${ROUTE_TABLE_ITEM}`,
      `GET ${ROUTE_TABLE_ITEM}`,
      `PATCH ${ROUTE_TABLE_ITEM}`,
      `PUT ${ROUTE_TABLE_ITEM}`,
      `GET ${ROUTE_TABLE_ITEM}/routes`,
      `DELETE ${ROUTE_TABLE_ITEM}/routes/{routeName}`,
      `GET ${ROUTE_TABLE_ITEM}/routes/{routeName}`,
      `PUT ${ROUTE_TABLE_ITEM}/routes/{routeName}`,
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listAllRouteTables hits the subscription route table path", async () => {
    const payload = { value: [{ name: "testrt", location: "westus" }], nextLink: "next" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.listAllRouteTables({ subscriptionId: "subid" });
    expect(result).toEqual(payload);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/subscriptions/subid/providers/Microsoft.Network/routeTables");
    expect(url.searchParams.get("api-version")).toBe("2018-12-01");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("listRouteTables encodes the resource group in the path", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch });
    await client.listRouteTables({ subscriptionId: "subid", resourceGroupName: "rg 1" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/subid/resourceGroups/rg%201/providers/Microsoft.Network/routeTables"
    );
  });

  test("getRouteTable forwards $expand and sends the bearer token", async () => {
    const table = { name: "testrt", properties: { disableBgpRoutePropagation: false } };
    const { fetch, calls } = mockFetch(() => json(table));
    const client = new OrchidClient({ fetch, bearerToken: "token-123" });
    const result = await client.getRouteTable({ ...tableScope, $expand: "subnets" });
    expect(result).toEqual(table);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.Network/routeTables/testrt"
    );
    expect(url.searchParams.get("$expand")).toBe("subnets");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
  });

  test("createOrUpdateRouteTable sends the JSON body with PUT", async () => {
    const body = { location: "westus", tags: { tag1: "value1" } };
    const { fetch, calls } = mockFetch(() => json(body, 201));
    const client = new OrchidClient({ fetch });
    const result = await client.createOrUpdateRouteTable({ ...tableScope, body });
    expect(result).toEqual(body);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);
  });

  test("updateRouteTableTags sends PATCH with the tags payload", async () => {
    const { fetch, calls } = mockFetch(() => json({ tags: { tag1: "value1" } }));
    const client = new OrchidClient({ fetch });
    await client.updateRouteTableTags({ ...tableScope, body: { tags: { tag1: "value1" } } });
    expect(calls[0]?.method).toBe("PATCH");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ tags: { tag1: "value1" } });
  });

  test("deleteRouteTable and deleteRoute resolve on a 204 response", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await expect(client.deleteRouteTable(tableScope)).resolves.toBeUndefined();
    await expect(client.deleteRoute(scope)).resolves.toBeUndefined();
    expect(calls.map((c) => c.method)).toEqual(["DELETE", "DELETE"]);
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(
      "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.Network/routeTables/testrt/routes/route1"
    );
  });

  test("listRoutes, getRoute and createOrUpdateRoute round-trip route payloads", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ value: [sampleRoute] }) : json(sampleRoute)
    );
    const client = new OrchidClient({ fetch });
    const list = await client.listRoutes(tableScope);
    expect(list.value).toEqual([sampleRoute]);
    const fetched = await client.getRoute(scope);
    expect(fetched).toEqual(sampleRoute);
    const created = await client.createOrUpdateRoute({ ...scope, body: sampleRoute });
    expect(created).toEqual(sampleRoute);
    expect(calls.map((c) => c.method)).toEqual(["GET", "GET", "PUT"]);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listRouteTables(tableScope)).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listRoutes(tableScope).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getRoute(scope)).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listAllRouteTables({ subscriptionId: "subid" })).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("rejects missing path parameters and unsupported protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/routeTables")).toThrow("Unsupported protocol");
    const http = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    expect(() =>
      http.getRouteTable({ subscriptionId: "", resourceGroupName: "rg1", routeTableName: "rt" })
    ).toThrow("Missing path parameter: subscriptionId");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listRoutes(tableScope, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(10);
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("route_tables_list_all handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [{ name: "testrt" }] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "route_tables_list_all");
    if (!tool) {
      throw new Error("route_tables_list_all tool missing");
    }
    const result = await tool.handler({ subscriptionId: "subid" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"value\":[{\"name\":\"testrt\"}]}");
    expect(calls).toHaveLength(1);
  });

  test("route_tables_get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("route_tables_get", { subscriptionId: "subid" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("route_tables_get", tableScope);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("route write handlers forward bodies and delete handlers report no content", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 3 ? new Response(null, { status: 204 }) : json({ name: "route1" })
    );
    const server = createMcpServer(new OrchidClient({ fetch }));
    const created = await server.callTool("routes_create_or_update", {
      ...scope,
      body: { properties: { addressPrefix: "10.0.3.0/24", nextHopType: "Internet" } },
    });
    expect(created.isError).toBeUndefined();
    const updated = await server.callTool("route_tables_create_or_update", {
      ...tableScope,
      body: { location: "westus" },
    });
    expect(updated.isError).toBeUndefined();
    const deleted = await server.callTool("routes_delete", scope);
    expect(deleted.content[0]?.text).toBe("204: No content");
    expect(calls.map((c) => c.method)).toEqual(["PUT", "PUT", "DELETE"]);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(10);
  });
});
