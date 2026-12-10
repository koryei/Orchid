import { describe, expect, test } from "bun:test";
import {
  ApiError,
  RouteTableClient,
  SDK_ENDPOINTS,
  buildPath,
  createClient,
  sanitizePathParam,
} from "../src/client.js";
import type { Route, RouteTable } from "../src/client.js";
import {
  MCP_TOOLS,
  RoutesCreateOrUpdateInput,
  RoutesListInput,
  RouteTablesCreateOrUpdateInput,
  createTools,
  findTool,
} from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
  body: string | undefined;
  headers: Record<string, string>;
}

const ROUTE_TABLE: RouteTable = {
  id: "/subscriptions/sub-1/resourceGroups/rg/providers/Microsoft.Network/routeTables/rt-1",
  location: "westus",
  name: "rt-1",
  tags: { env: "test" },
  type: "Microsoft.Network/routeTables",
  etag: "W/\"etag-1\"",
  properties: {
    provisioningState: "Succeeded",
    routes: [],
    subnets: [],
  },
};

const ROUTE: Route = {
  id: "/subscriptions/sub-1/resourceGroups/rg/providers/Microsoft.Network/routeTables/rt-1/routes/route-1",
  name: "route-1",
  etag: "W/\"etag-2\"",
  properties: {
    addressPrefix: "10.0.0.0/16",
    nextHopType: "VirtualAppliance",
    nextHopIpAddress: "10.0.0.4",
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
    const headerRecord: Record<string, string> = {};
    new Headers(init?.headers).forEach((value, key) => {
      headerRecord[key] = value;
    });
    calls.push({
      url: String(input),
      method: init?.method ?? "GET",
      body: typeof init?.body === "string" ? init.body : undefined,
      headers: headerRecord,
    });
    return queue.shift() ?? jsonResponse({ error: "unexpected call" }, 500);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

const scope = {
  subscriptionId: "sub-1",
  resourceGroupName: "rg",
  routeTableName: "rt-1",
};

describe("endpoint manifest", () => {
  test("SDK_ENDPOINTS covers all 9 route table operations", () => {
    expect(SDK_ENDPOINTS.length).toBe(9);
    const keys = new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    expect(keys.has("GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/routeTables")).toBe(true);
    expect(
      keys.has(
        "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeTables"
      )
    ).toBe(true);
    expect(
      keys.has(
        "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeTables/{routeTableName}"
      )
    ).toBe(true);
    expect(
      keys.has(
        "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeTables/{routeTableName}"
      )
    ).toBe(true);
    expect(
      keys.has(
        "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeTables/{routeTableName}"
      )
    ).toBe(true);
    expect(
      keys.has(
        "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeTables/{routeTableName}/routes"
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
    expect(
      keys.has(
        "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeTables/{routeTableName}/routes/{routeName}"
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
      buildPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeTables/{routeTableName}",
        scope
      )
    ).toBe("/subscriptions/sub-1/resourceGroups/rg/providers/Microsoft.Network/routeTables/rt-1");
  });

  test("buildPath throws on a missing parameter", () => {
    expect(() => buildPath("/subscriptions/{subscriptionId}", {})).toThrow("Missing required path parameter");
  });

  test("sanitizePathParam blocks traversal, CRLF and empty values", () => {
    expect(sanitizePathParam("rg/name")).toBe("rg/name");
    expect(() => sanitizePathParam("../../etc/passwd")).toThrow("Unsafe path parameter");
    expect(() => sanitizePathParam("a%2eb")).toThrow("Unsafe path parameter");
    expect(() => sanitizePathParam("a\r\nb")).toThrow("Unsafe path parameter");
    expect(() => sanitizePathParam("")).toThrow("Unsafe path parameter");
  });
});

describe("RouteTableClient", () => {
  test("listAll calls the subscription-wide route table endpoint with api-version", async () => {
    const mock = makeFetch([jsonResponse({ value: [ROUTE_TABLE], nextLink: "next" })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.listAll({ subscriptionId: "sub-1" });

    expect(result?.value?.[0]?.name).toBe("rt-1");
    expect(result?.nextLink).toBe("next");
    const call = mock.calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/subscriptions/sub-1/providers/Microsoft.Network/routeTables");
    expect(url.searchParams.get("api-version")).toBe("2017-03-01");
    expect(call?.headers["accept"]).toBe("application/json");
  });

  test("list scopes to the resource group", async () => {
    const mock = makeFetch([jsonResponse({ value: [ROUTE_TABLE] })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.list({ subscriptionId: "sub-1", resourceGroupName: "rg" });

    expect(result?.value?.length).toBe(1);
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub-1/resourceGroups/rg/providers/Microsoft.Network/routeTables"
    );
  });

  test("get forwards $expand and resolves a route table", async () => {
    const mock = makeFetch([jsonResponse(ROUTE_TABLE)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.get({ ...scope, expand: "routes" });

    expect(result?.location).toBe("westus");
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/sub-1/resourceGroups/rg/providers/Microsoft.Network/routeTables/rt-1"
    );
    expect(url.searchParams.get("$expand")).toBe("routes");
  });

  test("createOrUpdate PUTs the JSON body and reports the status", async () => {
    const mock = makeFetch([jsonResponse(ROUTE_TABLE, 201)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.createOrUpdate({ ...scope, body: { location: "westus", tags: { env: "test" } } });

    expect(result.status).toBe(201);
    expect(result.routeTable?.name).toBe("rt-1");
    const call = mock.calls[0];
    expect(call?.method).toBe("PUT");
    expect(call?.body).toBe(JSON.stringify({ location: "westus", tags: { env: "test" } }));
    expect(call?.headers["content-type"]).toBe("application/json");
  });

  test("del accepts 202 and returns the status code", async () => {
    const mock = makeFetch([emptyResponse(202)]);
    const client = createClient({ fetch: mock.fetch });
    const status = await client.del(scope);

    expect(status).toBe(202);
    expect(mock.calls[0]?.method).toBe("DELETE");
  });

  test("listRoutes forwards $filter, $top and $skipToken", async () => {
    const mock = makeFetch([jsonResponse({ value: [ROUTE] })]);
    const client = new RouteTableClient({ fetch: mock.fetch, baseUrl: "https://example.test" });
    const result = await client.listRoutes({ ...scope, filter: "name eq 'route-1'", top: 10, skipToken: "token-1" });

    expect(result?.value?.[0]?.properties?.nextHopType).toBe("VirtualAppliance");
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.searchParams.get("$filter")).toBe("name eq 'route-1'");
    expect(url.searchParams.get("$top")).toBe("10");
    expect(url.searchParams.get("$skipToken")).toBe("token-1");
  });

  test("getRoute returns a single route", async () => {
    const mock = makeFetch([jsonResponse(ROUTE)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.getRoute({ ...scope, routeName: "route-1" });

    expect(result?.properties?.addressPrefix).toBe("10.0.0.0/16");
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub-1/resourceGroups/rg/providers/Microsoft.Network/routeTables/rt-1/routes/route-1"
    );
  });

  test("createOrUpdateRoute PUTs the route body", async () => {
    const mock = makeFetch([jsonResponse(ROUTE)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.createOrUpdateRoute({ ...scope, routeName: "route-1", body: ROUTE });

    expect(result.status).toBe(200);
    expect(mock.calls[0]?.method).toBe("PUT");
    expect(mock.calls[0]?.body).toContain("10.0.0.0/16");
  });

  test("delRoute accepts 204 NoContent", async () => {
    const mock = makeFetch([emptyResponse(204)]);
    const client = createClient({ fetch: mock.fetch });
    const status = await client.delRoute({ ...scope, routeName: "route-1" });

    expect(status).toBe(204);
    expect(mock.calls[0]?.method).toBe("DELETE");
  });

  test("retries a 429 response with Retry-After and then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "rate limited" }, 429, { "Retry-After": "0" }),
      jsonResponse({ value: [ROUTE_TABLE] }),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.listAll({ subscriptionId: "sub-1" });

    expect(result?.value?.length).toBe(1);
    expect(mock.calls.length).toBe(2);
  });

  test("retries 503 twice before giving up and throws ApiError", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ error: "unavailable" }, 503),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });

    await expect(client.listAll({ subscriptionId: "sub-1" })).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError on a 404 without retrying", async () => {
    const mock = makeFetch([jsonResponse({ error: "not found" }, 404)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.get(scope)).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(1);
  });

  test("tolerates a non-JSON success body", async () => {
    const mock = makeFetch([rawResponse("OK")]);
    const client = createClient({ fetch: mock.fetch });
    const status = await client.del(scope);

    expect(status).toBe(200);
  });

  test("rejects an empty subscription id before issuing a request", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch });

    await expect(client.listAll({ subscriptionId: "  " })).rejects.toThrow("subscriptionId is required");
    expect(mock.calls.length).toBe(0);
  });

  test("rejects a CRLF header injection", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch, headers: { "x-test": "a\r\nb" } });

    await expect(client.listAll({ subscriptionId: "sub-1" })).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
  });

  test("rejects a non-http base URL protocol", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch, baseUrl: "file:///etc/passwd" });

    await expect(client.listAll({ subscriptionId: "sub-1" })).rejects.toThrow("Unsupported protocol");
  });
});

describe("MCP tool handlers", () => {
  test("routetables_list handler validates input and calls the SDK", async () => {
    const mock = makeFetch([jsonResponse({ value: [ROUTE_TABLE] })]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((candidate) => candidate.name === "routetables_list");
    expect(entry).toBeDefined();
    if (!entry) return;

    const parsed = entry.inputSchema.safeParse({ subscriptionId: "sub-1", resourceGroupName: "rg" });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await entry.handler(parsed.data);
    expect(result).toBeDefined();
    expect(mock.calls.length).toBe(1);
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub-1/resourceGroups/rg/providers/Microsoft.Network/routeTables"
    );
  });

  test("routetables_create_or_update handler sends the route table body", async () => {
    const mock = makeFetch([jsonResponse(ROUTE_TABLE, 201)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((candidate) => candidate.name === "routetables_create_or_update");
    expect(entry).toBeDefined();
    if (!entry) return;

    const parsed = entry.inputSchema.safeParse({ ...scope, body: { location: "westus" } });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await entry.handler(parsed.data);
    expect(result).toEqual({ routeTable: ROUTE_TABLE, status: 201 });
    expect(mock.calls[0]?.method).toBe("PUT");
    expect(mock.calls[0]?.body).toBe(JSON.stringify({ location: "westus" }));
  });

  test("routetables_delete handler resolves a 202", async () => {
    const mock = makeFetch([emptyResponse(202)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((candidate) => candidate.name === "routetables_delete");
    expect(entry).toBeDefined();
    if (!entry) return;

    const result = await entry.handler(scope);
    expect(result).toEqual({ deleted: true, status: 202 });
    expect(mock.calls[0]?.method).toBe("DELETE");
  });

  test("routes_get handler returns the route", async () => {
    const mock = makeFetch([jsonResponse(ROUTE)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((candidate) => candidate.name === "routes_get");
    expect(entry).toBeDefined();
    if (!entry) return;

    const result = await entry.handler({ ...scope, routeName: "route-1" });
    expect(result).toEqual(ROUTE);
  });

  test("routes_create_or_update handler PUTs the route", async () => {
    const mock = makeFetch([jsonResponse(ROUTE)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((candidate) => candidate.name === "routes_create_or_update");
    expect(entry).toBeDefined();
    if (!entry) return;

    const result = await entry.handler({ ...scope, routeName: "route-1", body: ROUTE });
    expect(result).toEqual({ route: ROUTE, status: 200 });
    expect(mock.calls[0]?.method).toBe("PUT");
  });

  test("routetables_get handler returns the route table", async () => {
    const mock = makeFetch([jsonResponse(ROUTE_TABLE)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((candidate) => candidate.name === "routetables_get");
    expect(entry).toBeDefined();
    if (!entry) return;

    const result = await entry.handler(scope);
    expect(result).toEqual(ROUTE_TABLE);
  });

  test("routetables_list_all handler returns the list result", async () => {
    const mock = makeFetch([jsonResponse({ value: [ROUTE_TABLE] })]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((candidate) => candidate.name === "routetables_list_all");
    expect(entry).toBeDefined();
    if (!entry) return;

    const result = await entry.handler({ subscriptionId: "sub-1" });
    expect(result).toEqual({ value: [ROUTE_TABLE] });
  });

  test("routes_list and routes_delete handlers reach the SDK", async () => {
    const mock = makeFetch([jsonResponse({ value: [ROUTE] }), emptyResponse(204)]);
    const tools = createTools({ fetch: mock.fetch });
    const listEntry = tools.find((candidate) => candidate.name === "routes_list");
    const deleteEntry = tools.find((candidate) => candidate.name === "routes_delete");
    expect(listEntry).toBeDefined();
    expect(deleteEntry).toBeDefined();
    if (!listEntry || !deleteEntry) return;

    const listResult = await listEntry.handler({ ...scope, top: 5 });
    expect(listResult).toEqual({ value: [ROUTE] });
    expect(new URL(mock.calls[0]?.url ?? "").searchParams.get("$top")).toBe("5");

    const deleteResult = await deleteEntry.handler({ ...scope, routeName: "route-1" });
    expect(deleteResult).toEqual({ deleted: true, status: 204 });
    expect(mock.calls[1]?.method).toBe("DELETE");
  });
});

describe("Zod schemas", () => {
  test("RouteTablesCreateOrUpdateInput requires the body", () => {
    expect(RouteTablesCreateOrUpdateInput.safeParse(scope).success).toBe(false);
    expect(RouteTablesCreateOrUpdateInput.safeParse({ ...scope, body: {} }).success).toBe(true);
  });

  test("RoutesListInput rejects unknown properties and empty ids", () => {
    expect(RoutesListInput.safeParse({ ...scope, unexpected: true }).success).toBe(false);
    expect(RoutesListInput.safeParse({ ...scope, subscriptionId: "" }).success).toBe(false);
    expect(RoutesListInput.safeParse({ ...scope, top: 0 }).success).toBe(false);
    expect(RoutesListInput.safeParse({ ...scope, top: 3 }).success).toBe(true);
  });

  test("RoutesCreateOrUpdateInput validates nextHopType against the enum", () => {
    const base = { ...scope, routeName: "route-1" };
    expect(
      RoutesCreateOrUpdateInput.safeParse({
        ...base,
        body: { properties: { nextHopType: "Bogus" } },
      }).success
    ).toBe(false);
    expect(
      RoutesCreateOrUpdateInput.safeParse({
        ...base,
        body: { properties: { nextHopType: "Internet", addressPrefix: "0.0.0.0/0" } },
      }).success
    ).toBe(true);
    expect(
      RoutesCreateOrUpdateInput.safeParse({
        ...base,
        body: { properties: { nextHopType: "Internet" }, surprise: 1 },
      }).success
    ).toBe(false);
  });
});
