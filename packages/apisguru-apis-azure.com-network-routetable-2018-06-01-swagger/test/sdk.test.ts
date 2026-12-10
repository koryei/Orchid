import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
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

function empty(status = 204): Response {
  return new Response(null, { status });
}

const TABLES_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeTables";
const TABLE_TEMPLATE = `${TABLES_TEMPLATE}/{routeTableName}`;
const ROUTES_TEMPLATE = `${TABLE_TEMPLATE}/routes`;
const ROUTE_TEMPLATE = `${ROUTES_TEMPLATE}/{routeName}`;

const TABLE_PATH = "/subscriptions/sub/resourceGroups/rg1/providers/Microsoft.Network/routeTables";
const TABLE_URL = `${TABLE_PATH}/testrt`;
const ROUTES_URL = `${TABLE_URL}/routes`;
const ROUTE_URL = `${ROUTES_URL}/route1`;
const TABLE_PARAMS = { subscriptionId: "sub", resourceGroupName: "rg1", routeTableName: "testrt" };
const ROUTE_PARAMS = { ...TABLE_PARAMS, routeName: "route1" };

const table: RouteTable = {
  id: TABLE_URL,
  name: "testrt",
  type: "Microsoft.Network/routeTables",
  location: "westus",
  properties: { provisioningState: "Succeeded", routes: [] },
};

describe("SDK endpoint manifest", () => {
  test("covers all 10 OpenAPI operations", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toHaveLength(10);
    expect(new Set(keys).size).toBe(10);
    expect(keys).toEqual([
      `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/routeTables`,
      `GET ${TABLES_TEMPLATE}`,
      `DELETE ${TABLE_TEMPLATE}`,
      `GET ${TABLE_TEMPLATE}`,
      `PATCH ${TABLE_TEMPLATE}`,
      `PUT ${TABLE_TEMPLATE}`,
      `GET ${ROUTES_TEMPLATE}`,
      `DELETE ${ROUTE_TEMPLATE}`,
      `GET ${ROUTE_TEMPLATE}`,
      `PUT ${ROUTE_TEMPLATE}`,
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient route tables", () => {
  test("routeTablesListAll builds the subscription-scoped URL with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [table] }));
    const client = new OrchidClient({ fetch });
    const result = await client.routeTablesListAll({ subscriptionId: "sub" });
    expect(result.value).toEqual([table]);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/subscriptions/sub/providers/Microsoft.Network/routeTables");
    expect(url.searchParams.get("api-version")).toBe("2018-06-01");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("routeTablesList encodes the resource group path segment", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch });
    await client.routeTablesList({ subscriptionId: "sub", resourceGroupName: "rg 1" });
    const pathname = new URL(calls[0]?.url ?? "").pathname;
    expect(pathname).toBe("/subscriptions/sub/resourceGroups/rg%201/providers/Microsoft.Network/routeTables");
  });

  test("routeTablesGet forwards $expand and sends the bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json(table));
    const client = new OrchidClient({ fetch, accessToken: "token-123" });
    const result = await client.routeTablesGet({ ...TABLE_PARAMS, expand: "routes" });
    expect(result.name).toBe("testrt");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(TABLE_URL);
    expect(url.searchParams.get("$expand")).toBe("routes");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
  });

  test("routeTablesUpdateTags sends a PATCH body and routeTablesCreateOrUpdate a PUT body", async () => {
    const { fetch, calls } = mockFetch(() => json(table));
    const client = new OrchidClient({ fetch });
    await client.routeTablesUpdateTags({ ...TABLE_PARAMS, body: { tags: { tag1: "value1" } } });
    await client.routeTablesCreateOrUpdate({ ...TABLE_PARAMS, body: table });
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.body).toBe('{"tags":{"tag1":"value1"}}');
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[1]?.method).toBe("PUT");
    expect(JSON.parse(calls[1]?.body ?? "{}").name).toBe("testrt");
  });

  test("routeTablesDelete resolves undefined for a 204 response", async () => {
    const { fetch, calls } = mockFetch(() => empty());
    const client = new OrchidClient({ fetch });
    await expect(client.routeTablesDelete(TABLE_PARAMS)).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(TABLE_URL);
  });
});

describe("OrchidClient routes", () => {
  test("routesList and routesGet hit the nested route URLs", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [{ name: "route1" }] }));
    const client = new OrchidClient({ fetch });
    await client.routesList(ROUTE_PARAMS);
    await client.routesGet(ROUTE_PARAMS);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(ROUTES_URL);
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(ROUTE_URL);
    expect(calls[1]?.method).toBe("GET");
  });

  test("routesCreateOrUpdate serialises the route body and routesDelete returns void", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ name: "route1", properties: { nextHopType: "Internet", addressPrefix: "10.0.3.0/24" } })
        : empty()
    );
    const client = new OrchidClient({ fetch });
    const created = await client.routesCreateOrUpdate({
      ...ROUTE_PARAMS,
      body: { properties: { nextHopType: "Internet", addressPrefix: "10.0.3.0/24" } },
    });
    expect(created.properties?.nextHopType).toBe("Internet");
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}").properties.nextHopType).toBe("Internet");
    await expect(client.routesDelete(ROUTE_PARAMS)).resolves.toBeUndefined();
    expect(calls[1]?.method).toBe("DELETE");
  });

  test("missing path parameters are rejected before any request", () => {
    const { fetch, calls } = mockFetch(() => json(table));
    const client = new OrchidClient({ fetch });
    expect(() => client.routesGet({ ...ROUTE_PARAMS, routeTableName: "" })).toThrow(
      "Missing path parameter: routeTableName"
    );
    expect(calls).toHaveLength(0);
  });
});

describe("OrchidClient resilience", () => {
  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.routeTablesListAll({ subscriptionId: "sub" })).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.routeTablesListAll({ subscriptionId: "sub" }).catch((err: unknown) => err);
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
    await expect(client.routeTablesListAll({ subscriptionId: "sub" })).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.routeTablesListAll({ subscriptionId: "sub" })).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.routeTablesListAll({ subscriptionId: "sub" }, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });

  test("rejects unsupported protocols and CRLF header values", async () => {
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/subscriptions")).toThrow(
      "Unsupported protocol"
    );
    const { fetch, calls } = mockFetch(() => json(table));
    const client = new OrchidClient({ fetch, headers: { "X-Injected": "value\r\nHost: evil" }, maxRetries: 0 });
    await expect(client.routeTablesListAll({ subscriptionId: "sub" })).rejects.toThrow("Invalid CRLF sequence");
    expect(calls).toHaveLength(0);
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

  test("route_tables_get handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(table));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "route_tables_get");
    if (!tool) {
      throw new Error("route_tables_get tool missing");
    }
    const result = await tool.handler(TABLE_PARAMS);
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}").name).toBe("testrt");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(TABLE_URL);
  });

  test("routes_create_or_update handler forwards the validated body", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "route1" }, 201));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("routes_create_or_update", {
      ...ROUTE_PARAMS,
      body: { properties: { nextHopType: "VirtualAppliance", nextHopIpAddress: "10.0.0.4" } },
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}").properties.nextHopType).toBe("VirtualAppliance");
  });

  test("handlers report invalid input and HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("route_tables_list", { subscriptionId: "sub" });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("resourceGroupName");
    const failure = await server.callTool("route_tables_list", { subscriptionId: "sub", resourceGroupName: "rg1" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(10);
    expect(server.name).toBe("apisguru-apis-azure.com-network-routetable-2018-06-01-swagger");
  });
});
