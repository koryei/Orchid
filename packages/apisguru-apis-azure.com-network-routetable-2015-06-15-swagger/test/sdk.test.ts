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
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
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

const SUB = "sub-1";
const RG = "rg-1";
const TABLE = "table-1";
const ROUTE_NAME = "route-1";
const PREFIX = `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.Network/routeTables`;

const TEMPLATE_TABLES =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeTables";
const TEMPLATE_TABLE = `${TEMPLATE_TABLES}/{routeTableName}`;
const TEMPLATE_ROUTES = `${TEMPLATE_TABLE}/routes`;
const TEMPLATE_ROUTE = `${TEMPLATE_ROUTES}/{routeName}`;

const EXPECTED_ENDPOINTS = [
  "GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/routeTables",
  `GET ${TEMPLATE_TABLES}`,
  `GET ${TEMPLATE_TABLE}`,
  `PUT ${TEMPLATE_TABLE}`,
  `DELETE ${TEMPLATE_TABLE}`,
  `GET ${TEMPLATE_ROUTES}`,
  `GET ${TEMPLATE_ROUTE}`,
  `PUT ${TEMPLATE_ROUTE}`,
  `DELETE ${TEMPLATE_ROUTE}`,
];

const ROUTE_TABLE: RouteTable = {
  id: `${PREFIX}/${TABLE}`,
  location: "westus",
  name: TABLE,
  tags: { env: "test" },
  type: "Microsoft.Network/routeTables",
  properties: { provisioningState: "Succeeded", routes: [] },
};

const ROUTE_TABLE_LIST: RouteTableListResult = {
  value: [ROUTE_TABLE],
  nextLink: `${PREFIX}?$skip=1`,
};

const ROUTE_RESOURCE: Route = {
  id: `${PREFIX}/${TABLE}/routes/${ROUTE_NAME}`,
  name: ROUTE_NAME,
  properties: { addressPrefix: "10.0.0.0/16", nextHopType: "VnetLocal" },
};

const TABLE_PARAMS = { subscriptionId: SUB, resourceGroupName: RG, routeTableName: TABLE };
const ROUTE_PARAMS = { ...TABLE_PARAMS, routeName: ROUTE_NAME };

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toEqual([
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/routeTables",
      `GET ${TEMPLATE_TABLES}`,
      `DELETE ${TEMPLATE_TABLE}`,
      `GET ${TEMPLATE_TABLE}`,
      `PUT ${TEMPLATE_TABLE}`,
      `GET ${TEMPLATE_ROUTES}`,
      `DELETE ${TEMPLATE_ROUTE}`,
      `GET ${TEMPLATE_ROUTE}`,
      `PUT ${TEMPLATE_ROUTE}`,
    ]);
    expect(SDK_ENDPOINTS.map((endpoint) => endpoint.operationId)).toEqual([
      "RouteTables_ListAll",
      "RouteTables_List",
      "RouteTables_Delete",
      "RouteTables_Get",
      "RouteTables_CreateOrUpdate",
      "Routes_List",
      "Routes_Delete",
      "Routes_Get",
      "Routes_CreateOrUpdate",
    ]);
    expect(new Set(keys).size).toBe(keys.length);
  });
});

describe("OrchidClient", () => {
  test("routeTablesListAll hits the subscription-wide collection", async () => {
    const { fetch, calls } = mockFetch(() => json(ROUTE_TABLE_LIST));
    const client = new OrchidClient({ fetch });
    const result = await client.routeTablesListAll({ subscriptionId: SUB });
    expect(result).toEqual(ROUTE_TABLE_LIST);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/subscriptions/sub-1/providers/Microsoft.Network/routeTables");
    expect(url.searchParams.get("api-version")).toBe("2015-06-15");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("routeTablesList scopes the call to a resource group", async () => {
    const { fetch, calls } = mockFetch(() => json(ROUTE_TABLE_LIST));
    const client = createClient({ fetch });
    await client.routeTablesList({ subscriptionId: SUB, resourceGroupName: RG });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.Network/routeTables"
    );
    expect(url.searchParams.get("api-version")).toBe("2015-06-15");
  });

  test("routeTablesGet forwards the $expand query parameter", async () => {
    const { fetch, calls } = mockFetch(() => json(ROUTE_TABLE));
    const client = new OrchidClient({ fetch });
    const result = await client.routeTablesGet({ ...TABLE_PARAMS, expand: "routes" });
    expect(result).toEqual(ROUTE_TABLE);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`${PREFIX}/${TABLE}`);
    expect(url.searchParams.get("$expand")).toBe("routes");
  });

  test("routeTablesCreateOrUpdate sends a PUT with a JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json(ROUTE_TABLE, 201));
    const client = new OrchidClient({ fetch, apiVersion: "2016-05-01" });
    const result = await client.routeTablesCreateOrUpdate({ ...TABLE_PARAMS, body: ROUTE_TABLE });
    expect(result).toEqual(ROUTE_TABLE);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.body).toBe(JSON.stringify(ROUTE_TABLE));
    expect(new URL(calls[0]?.url ?? "").searchParams.get("api-version")).toBe("2016-05-01");
  });

  test("routeTablesDelete resolves without a payload on 204", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await expect(client.routeTablesDelete(TABLE_PARAMS)).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("routesList and routesGet target nested route paths", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/routes") ? json({ value: [ROUTE_RESOURCE] }) : json(ROUTE_RESOURCE)
    );
    const client = new OrchidClient({ fetch });
    const listed = await client.routesList(TABLE_PARAMS);
    expect(listed.value).toEqual([ROUTE_RESOURCE]);
    const fetched = await client.routesGet(ROUTE_PARAMS);
    expect(fetched).toEqual(ROUTE_RESOURCE);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${PREFIX}/${TABLE}/routes`);
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(`${PREFIX}/${TABLE}/routes/${ROUTE_NAME}`);
  });

  test("routesCreateOrUpdate and routesDelete use PUT and DELETE", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json(ROUTE_RESOURCE) : new Response(null, { status: 200 })
    );
    const client = new OrchidClient({ fetch });
    const created = await client.routesCreateOrUpdate({ ...ROUTE_PARAMS, body: ROUTE_RESOURCE });
    expect(created).toEqual(ROUTE_RESOURCE);
    await client.routesDelete(ROUTE_PARAMS);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.body).toBe(JSON.stringify(ROUTE_RESOURCE));
    expect(calls[1]?.method).toBe("DELETE");
  });

  test("sends the bearer token when an access token is configured", async () => {
    const { fetch, calls } = mockFetch(() => json(ROUTE_TABLE_LIST));
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    await client.routeTablesListAll({ subscriptionId: SUB });
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(ROUTE_TABLE_LIST)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.routeTablesListAll({ subscriptionId: SUB })).resolves.toEqual(ROUTE_TABLE_LIST);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 503, message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.routeTablesListAll({ subscriptionId: SUB }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: 503, message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry a 404 and reports the response body", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "subscription not found" }, 404));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    const error = await client.routeTablesGet(TABLE_PARAMS).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(404);
      expect(error.body).toEqual({ message: "subscription not found" });
    }
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.routesList(TABLE_PARAMS)).rejects.toThrow("Malformed JSON response");
  });

  test("rejects unsafe path parameters and unsupported protocols", async () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/subscriptions/x/routeTables")).toThrow("Unsupported protocol");
    await expect(client.routeTablesGet({ ...TABLE_PARAMS, subscriptionId: "" })).rejects.toThrow(
      "Missing required path parameter"
    );
    await expect(
      client.routeTablesGet({ ...TABLE_PARAMS, routeTableName: "../escape" })
    ).rejects.toThrow("Unsafe path parameter");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json(ROUTE_TABLE_LIST));
    const client = new OrchidClient({ fetch, headers: { "X-Trace": "a\r\nB: c" } });
    await expect(client.routeTablesListAll({ subscriptionId: SUB })).rejects.toThrow(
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
      client.routeTablesListAll({ subscriptionId: SUB }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual(EXPECTED_ENDPOINTS);
    expect(new Set(keys).size).toBe(EXPECTED_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
      expect(tool.inputSchema.safeParse({}).success).toBe(false);
    }
  });

  test("route_tables_list handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(ROUTE_TABLE_LIST));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "route_tables_list");
    if (!tool) {
      throw new Error("route_tables_list tool missing");
    }
    const result = await tool.handler({ subscriptionId: SUB, resourceGroupName: RG });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(ROUTE_TABLE_LIST));
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(PREFIX);
  });

  test("route_tables_create_or_update handler validates its body schema", async () => {
    const { fetch, calls } = mockFetch(() => json(ROUTE_TABLE));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const ok = await server.callTool("route_tables_create_or_update", {
      ...TABLE_PARAMS,
      body: { name: TABLE, properties: { routes: [{ properties: { nextHopType: "None" } }] } },
    });
    expect(ok.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    const invalid = await server.callTool("route_tables_create_or_update", {
      ...TABLE_PARAMS,
      body: { properties: { routes: [{ properties: { nextHopType: "Nowhere" } }] } },
    });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
  });

  test("routes_get handler returns the route payload", async () => {
    const { fetch } = mockFetch(() => json(ROUTE_RESOURCE));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "routes_get");
    if (!tool) {
      throw new Error("routes_get tool missing");
    }
    const result = await tool.handler(ROUTE_PARAMS);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(ROUTE_RESOURCE));
  });

  test("handlers report HTTP failures and delete operations serialize null", async () => {
    const failing = createMcpServer(
      new OrchidClient({ fetch: mockFetch(() => json({ message: "unauthorized" }, 401)).fetch })
    );
    const failure = await failing.callTool("route_tables_list", {
      subscriptionId: SUB,
      resourceGroupName: RG,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);

    const deleting = createMcpServer(
      new OrchidClient({ fetch: mockFetch(() => new Response(null, { status: 202 })).fetch })
    );
    const removed = await deleting.callTool("routes_delete", ROUTE_PARAMS);
    expect(removed.isError).toBeUndefined();
    expect(removed.content[0]?.text).toBe("null");
  });

  test("callTool lists tools and rejects unknown names", async () => {
    const server = createMcpServer(
      new OrchidClient({ fetch: mockFetch(() => json(ROUTE_TABLE_LIST)).fetch })
    );
    const ok = await server.callTool("route_tables_list_all", { subscriptionId: SUB });
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe(JSON.stringify(ROUTE_TABLE_LIST));
    expect(server.listTools()).toHaveLength(EXPECTED_ENDPOINTS.length);
    expect(server.listTools()[0]?.name).toBe("route_tables_list_all");
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(unknown.content[0]?.text).toContain("Unknown tool");
  });
});
