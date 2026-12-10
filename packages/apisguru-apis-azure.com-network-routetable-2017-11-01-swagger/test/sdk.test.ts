import { describe, expect, test } from "bun:test";
import {
  ApiError,
  RouteTableClient,
  SDK_ENDPOINTS,
  buildPath,
  createClient,
  sanitizePathParam,
} from "../src/client.js";
import {
  MCP_TOOLS,
  RouteTablesGetInput,
  RoutesCreateOrUpdateInput,
  createTools,
  findTool,
} from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
  body: string | undefined;
}

const ROUTE_TABLE = {
  id: "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.Network/routeTables/testrt",
  location: "westus",
  name: "testrt",
  properties: {
    disableBgpRoutePropagation: false,
    provisioningState: "Succeeded",
    routes: [
      {
        id: "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.Network/routeTables/testrt/routes/route1",
        name: "route1",
        properties: {
          addressPrefix: "10.0.3.0/24",
          nextHopType: "VirtualNetworkGateway",
          provisioningState: "Succeeded",
        },
      },
    ],
  },
  type: "Microsoft.Network/routeTables",
};

const ROUTE = {
  id: "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.Network/routeTables/testrt/routes/route1",
  name: "route1",
  properties: {
    addressPrefix: "10.0.3.0/24",
    nextHopType: "Internet",
    provisioningState: "Succeeded",
  },
};

function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function emptyResponse(status: number): Response {
  return new Response(null, { status });
}

function rawResponse(body: string, status = 200): Response {
  return new Response(body, { status, headers: { "Content-Type": "application/json" } });
}

function makeFetch(responses: Response[]): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const queue = [...responses];
  const impl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    calls.push({
      url: String(input),
      method: init?.method ?? "GET",
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    return queue.shift() ?? jsonResponse({ error: "unexpected call" }, 500);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

describe("endpoint manifest", () => {
  test("SDK_ENDPOINTS covers all 10 route table operations", () => {
    expect(SDK_ENDPOINTS.length).toBe(10);
    const keys = new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    expect(keys.has("GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/routeTables")).toBe(true);
    expect(
      keys.has(
        "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeTables"
      )
    ).toBe(true);
    expect(
      keys.has(
        "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeTables/{routeTableName}"
      )
    ).toBe(true);
    expect(
      keys.has(
        "PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeTables/{routeTableName}"
      )
    ).toBe(true);
    expect(
      keys.has(
        "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeTables/{routeTableName}/routes/{routeName}"
      )
    ).toBe(true);
    expect(
      keys.has(
        "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeTables/{routeTableName}/routes/{routeName}"
      )
    ).toBe(true);
  });

  test("MCP_TOOLS matches SDK_ENDPOINTS one to one", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    const sdkKeys = new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    for (const tool of MCP_TOOLS) {
      expect(sdkKeys.has(`${tool.method} ${tool.path}`)).toBe(true);
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.description.length).toBeGreaterThan(0);
    }
    expect(findTool("routes_list")?.path).toBe(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeTables/{routeTableName}/routes"
    );
    expect(findTool("missing_tool")).toBeUndefined();
  });
});

describe("path handling", () => {
  test("buildPath substitutes every template parameter", () => {
    expect(
      buildPath("/subscriptions/{subscriptionId}/providers/Microsoft.Network/routeTables", {
        subscriptionId: "sub-1",
      })
    ).toBe("/subscriptions/sub-1/providers/Microsoft.Network/routeTables");
  });

  test("buildPath throws on a missing parameter", () => {
    expect(() => buildPath("/subscriptions/{subscriptionId}", {})).toThrow("Missing required path parameter");
  });

  test("sanitizePathParam blocks traversal and keeps slashes between segments", () => {
    expect(sanitizePathParam("/subscriptions/abc/resourceGroups/rg")).toBe("/subscriptions/abc/resourceGroups/rg");
    expect(() => sanitizePathParam("../../etc/passwd")).toThrow("Unsafe path parameter");
    expect(() => sanitizePathParam("a%2eb")).toThrow("Unsafe path parameter");
    expect(() => sanitizePathParam("a\r\nb")).toThrow("Unsafe path parameter");
    expect(() => sanitizePathParam("")).toThrow("Unsafe path parameter");
  });
});

describe("RouteTableClient", () => {
  test("listAllRouteTables calls the subscription endpoint with api-version", async () => {
    const mock = makeFetch([jsonResponse({ value: [ROUTE_TABLE], nextLink: "next" })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.listAllRouteTables({ subscriptionId: "sub-1" });

    expect(result?.value?.[0]?.name).toBe("testrt");
    const call = mock.calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/subscriptions/sub-1/providers/Microsoft.Network/routeTables");
    expect(url.searchParams.get("api-version")).toBe("2017-11-01");
  });

  test("listRouteTables scopes to the resource group", async () => {
    const mock = makeFetch([jsonResponse({ value: [ROUTE_TABLE] })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.listRouteTables({ subscriptionId: "sub-1", resourceGroupName: "rg1" });

    expect(result?.value?.length).toBe(1);
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub-1/resourceGroups/rg1/providers/Microsoft.Network/routeTables"
    );
  });

  test("getRouteTable forwards $expand and returns the route table", async () => {
    const mock = makeFetch([jsonResponse(ROUTE_TABLE)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.getRouteTable({
      subscriptionId: "sub-1",
      resourceGroupName: "rg1",
      routeTableName: "testrt",
      expand: "routes",
    });

    expect(result?.properties?.routes?.[0]?.name).toBe("route1");
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/sub-1/resourceGroups/rg1/providers/Microsoft.Network/routeTables/testrt"
    );
    expect(url.searchParams.get("$expand")).toBe("routes");
  });

  test("updateRouteTableTags issues a PATCH with the JSON body", async () => {
    const mock = makeFetch([jsonResponse({ ...ROUTE_TABLE, tags: { tag1: "value1" } })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.updateRouteTableTags({
      subscriptionId: "sub-1",
      resourceGroupName: "rg1",
      routeTableName: "testrt",
      body: { tags: { tag1: "value1" } },
    });

    expect(result?.tags?.tag1).toBe("value1");
    expect(mock.calls[0]?.method).toBe("PATCH");
    expect(mock.calls[0]?.body).toBe(JSON.stringify({ tags: { tag1: "value1" } }));
  });

  test("createOrUpdateRouteTable PUTs the route table body", async () => {
    const mock = makeFetch([jsonResponse(ROUTE_TABLE, 201)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.createOrUpdateRouteTable({
      subscriptionId: "sub-1",
      resourceGroupName: "rg1",
      routeTableName: "testrt",
      body: { location: "westus", properties: { disableBgpRoutePropagation: true } },
    });

    expect(result?.name).toBe("testrt");
    expect(mock.calls[0]?.method).toBe("PUT");
    expect(mock.calls[0]?.body).toContain("disableBgpRoutePropagation");
  });

  test("deleteRouteTable accepts 202 and 204", async () => {
    const mock = makeFetch([emptyResponse(202), emptyResponse(204)]);
    const client = createClient({ fetch: mock.fetch });
    const scope = { subscriptionId: "sub-1", resourceGroupName: "rg1", routeTableName: "testrt" };
    await client.deleteRouteTable(scope);
    await client.deleteRouteTable(scope);

    expect(mock.calls[0]?.method).toBe("DELETE");
    expect(mock.calls.length).toBe(2);
  });

  test("listRoutes returns the route list", async () => {
    const mock = makeFetch([jsonResponse({ value: [ROUTE] })]);
    const client = new RouteTableClient({ fetch: mock.fetch, baseUrl: "https://example.test" });
    const result = await client.listRoutes({
      subscriptionId: "sub-1",
      resourceGroupName: "rg1",
      routeTableName: "testrt",
    });

    expect(result?.value?.[0]?.properties?.nextHopType).toBe("Internet");
    expect(mock.calls[0]?.url).toStartWith("https://example.test/subscriptions/sub-1/");
  });

  test("getRoute resolves the route name into the path", async () => {
    const mock = makeFetch([jsonResponse(ROUTE)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.getRoute({
      subscriptionId: "sub-1",
      resourceGroupName: "rg1",
      routeTableName: "testrt",
      routeName: "route1",
    });

    expect(result?.name).toBe("route1");
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub-1/resourceGroups/rg1/providers/Microsoft.Network/routeTables/testrt/routes/route1"
    );
  });

  test("createOrUpdateRoute PUTs the route body", async () => {
    const mock = makeFetch([jsonResponse(ROUTE, 200)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.createOrUpdateRoute({
      subscriptionId: "sub-1",
      resourceGroupName: "rg1",
      routeTableName: "testrt",
      routeName: "route1",
      body: { properties: { addressPrefix: "10.0.3.0/24", nextHopType: "VirtualNetworkGateway" } },
    });

    expect(result?.properties?.addressPrefix).toBe("10.0.3.0/24");
    expect(mock.calls[0]?.method).toBe("PUT");
    expect(mock.calls[0]?.body).toContain("VirtualNetworkGateway");
  });

  test("deleteRoute accepts 200", async () => {
    const mock = makeFetch([emptyResponse(200)]);
    const client = createClient({ fetch: mock.fetch });
    await client.deleteRoute({
      subscriptionId: "sub-1",
      resourceGroupName: "rg1",
      routeTableName: "testrt",
      routeName: "route1",
    });

    expect(mock.calls[0]?.method).toBe("DELETE");
  });

  test("retries a 429 response with Retry-After and then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "rate limited" }, 429, { "Retry-After": "0" }),
      jsonResponse({ value: [ROUTE] }),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.listRoutes({
      subscriptionId: "sub-1",
      resourceGroupName: "rg1",
      routeTableName: "testrt",
    });

    expect(result?.value?.length).toBe(1);
    expect(mock.calls.length).toBe(2);
  });

  test("retries 503 and finally throws ApiError", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ error: "unavailable" }, 503),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });

    await expect(client.listAllRouteTables({ subscriptionId: "sub-1" })).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError on a 404 without retrying", async () => {
    const mock = makeFetch([jsonResponse({ error: "not found" }, 404)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(
      client.getRouteTable({ subscriptionId: "sub-1", resourceGroupName: "rg1", routeTableName: "missing" })
    ).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(1);
  });

  test("throws ApiError when a 200 response is malformed JSON", async () => {
    const mock = makeFetch([rawResponse("{not json")]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.listAllRouteTables({ subscriptionId: "sub-1" })).rejects.toBeInstanceOf(ApiError);
  });

  test("rejects an empty subscription id before issuing a request", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch });

    await expect(client.listRouteTables({ subscriptionId: "", resourceGroupName: "rg1" })).rejects.toThrow(
      "subscriptionId is required"
    );
    expect(mock.calls.length).toBe(0);
  });

  test("rejects a CRLF header injection", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch, headers: { "x-test": "a\r\nb" } });

    await expect(client.listAllRouteTables({ subscriptionId: "sub-1" })).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
  });

  test("rejects a non-http base URL protocol", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch, baseUrl: "file:///etc/passwd" });

    await expect(client.listAllRouteTables({ subscriptionId: "sub-1" })).rejects.toThrow("Unsupported protocol");
  });
});

describe("MCP tool handlers", () => {
  test("route_tables_get handler validates input and calls the SDK", async () => {
    const mock = makeFetch([jsonResponse(ROUTE_TABLE)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "route_tables_get");
    expect(entry).toBeDefined();
    if (!entry) return;

    const parsed = entry.inputSchema.safeParse({
      subscriptionId: "sub-1",
      resourceGroupName: "rg1",
      routeTableName: "testrt",
      expand: "routes",
    });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await entry.handler(parsed.data);
    expect(result).toBeDefined();
    expect(mock.calls.length).toBe(1);
    expect(new URL(mock.calls[0]?.url ?? "").searchParams.get("$expand")).toBe("routes");
  });

  test("route_tables_list handler returns the list result", async () => {
    const mock = makeFetch([jsonResponse({ value: [ROUTE_TABLE] })]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "route_tables_list");
    expect(entry).toBeDefined();
    if (!entry) return;

    const result = await entry.handler({ subscriptionId: "sub-1", resourceGroupName: "rg1" });
    expect(result).toEqual({ value: [ROUTE_TABLE] });
  });

  test("routes_create_or_update handler sends the route body", async () => {
    const mock = makeFetch([jsonResponse(ROUTE)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "routes_create_or_update");
    expect(entry).toBeDefined();
    if (!entry) return;

    const parsed = entry.inputSchema.safeParse({
      subscriptionId: "sub-1",
      resourceGroupName: "rg1",
      routeTableName: "testrt",
      routeName: "route1",
      body: { properties: { addressPrefix: "10.0.3.0/24", nextHopType: "Internet" } },
    });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    await entry.handler(parsed.data);
    expect(mock.calls[0]?.method).toBe("PUT");
    expect(mock.calls[0]?.body).toContain("10.0.3.0/24");
  });

  test("routes_delete handler resolves a 204", async () => {
    const mock = makeFetch([emptyResponse(204)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "routes_delete");
    expect(entry).toBeDefined();
    if (!entry) return;

    const result = await entry.handler({
      subscriptionId: "sub-1",
      resourceGroupName: "rg1",
      routeTableName: "testrt",
      routeName: "route1",
    });
    expect(result).toEqual({ deleted: true });
    expect(mock.calls[0]?.method).toBe("DELETE");
  });

  test("route_tables_update_tags handler PATCHes the tags object", async () => {
    const mock = makeFetch([jsonResponse({ ...ROUTE_TABLE, tags: { tag1: "value1", tag2: "value2" } })]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "route_tables_update_tags");
    expect(entry).toBeDefined();
    if (!entry) return;

    const result = await entry.handler({
      subscriptionId: "sub-1",
      resourceGroupName: "rg1",
      routeTableName: "testrt",
      body: { tags: { tag1: "value1", tag2: "value2" } },
    });
    expect(result).toEqual({ ...ROUTE_TABLE, tags: { tag1: "value1", tag2: "value2" } });
    expect(mock.calls[0]?.method).toBe("PATCH");
  });
});

describe("Zod schemas", () => {
  test("RouteTablesGetInput rejects unknown properties", () => {
    expect(
      RouteTablesGetInput.safeParse({ subscriptionId: "s", resourceGroupName: "rg", routeTableName: "rt", extra: 1 })
        .success
    ).toBe(false);
  });

  test("RouteTablesGetInput rejects an empty route table name", () => {
    expect(
      RouteTablesGetInput.safeParse({ subscriptionId: "s", resourceGroupName: "rg", routeTableName: "" }).success
    ).toBe(false);
  });

  test("RoutesCreateOrUpdateInput requires the body", () => {
    const scope = { subscriptionId: "s", resourceGroupName: "rg", routeTableName: "rt", routeName: "r" };
    expect(RoutesCreateOrUpdateInput.safeParse(scope).success).toBe(false);
    expect(
      RoutesCreateOrUpdateInput.safeParse({
        ...scope,
        body: { properties: { nextHopType: "None" } },
      }).success
    ).toBe(true);
  });
});
