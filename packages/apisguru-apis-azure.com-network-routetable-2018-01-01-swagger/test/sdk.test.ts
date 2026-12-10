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

const ROUTE_TABLE_BODY: RouteTable = {
  id: "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.Network/routeTables/testrt",
  location: "westus",
  name: "testrt",
  type: "Microsoft.Network/routeTables",
  properties: {
    provisioningState: "Succeeded",
    disableBgpRoutePropagation: false,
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
};

const ROUTE_BODY: Route = {
  id: "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.Network/routeTables/testrt/routes/route1",
  name: "route1",
  properties: {
    addressPrefix: "10.0.3.0/24",
    nextHopType: "Internet",
    provisioningState: "Succeeded",
  },
};

const BASE = {
  subscriptionId: "subid",
  resourceGroupName: "rg1",
  routeTableName: "testrt",
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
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
    expect(new Set(keys).size).toBe(keys.length);
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("routeTablesListAll hits the subscription path with api-version", async () => {
    const payload = { value: [ROUTE_TABLE_BODY] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    const result = await client.routeTablesListAll({ subscriptionId: "subid" });
    expect(result).toEqual(payload);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/subscriptions/subid/providers/Microsoft.Network/routeTables");
    expect(url.searchParams.get("api-version")).toBe("2018-01-01");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
  });

  test("routeTablesList encodes the resource group segment", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch });
    const result = await client.routeTablesList({ subscriptionId: "subid", resourceGroupName: "rg 1" });
    expect(result).toEqual({ value: [] });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/subid/resourceGroups/rg%201/providers/Microsoft.Network/routeTables"
    );
  });

  test("routeTablesGet sends $expand and returns the route table", async () => {
    const { fetch, calls } = mockFetch(() => json(ROUTE_TABLE_BODY));
    const client = new OrchidClient({ fetch });
    const result = await client.routeTablesGet({ ...BASE, expand: "subnets" });
    expect(result).toEqual(ROUTE_TABLE_BODY);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.pathname).toBe(
      "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.Network/routeTables/testrt"
    );
    expect(url.searchParams.get("$expand")).toBe("subnets");
  });

  test("routeTablesUpdateTags issues PATCH with the tags body", async () => {
    const tagged: RouteTable = { ...ROUTE_TABLE_BODY, tags: { tag1: "value1" } };
    const { fetch, calls } = mockFetch(() => json(tagged));
    const client = new OrchidClient({ fetch });
    const result = await client.routeTablesUpdateTags({ ...BASE, body: { tags: { tag1: "value1" } } });
    expect(result.tags).toEqual({ tag1: "value1" });
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ tags: { tag1: "value1" } });
  });

  test("routeTablesCreateOrUpdate issues PUT and accepts a 201 response", async () => {
    const { fetch, calls } = mockFetch(() => json(ROUTE_TABLE_BODY, 201));
    const client = new OrchidClient({ fetch });
    const result = await client.routeTablesCreateOrUpdate({ ...BASE, body: ROUTE_TABLE_BODY });
    expect(result.name).toBe("testrt");
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(ROUTE_TABLE_BODY);
  });

  test("routeTablesDelete tolerates an empty 204 body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    const result = await client.routeTablesDelete(BASE);
    expect(result).toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("routesList and routesGet address the nested route paths", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/routes") ? json({ value: [ROUTE_BODY] }) : json(ROUTE_BODY)
    );
    const client = new OrchidClient({ fetch });
    const listed = await client.routesList(BASE);
    expect(listed.value?.[0]?.name).toBe("route1");
    const got = await client.routesGet({ ...BASE, routeName: "route1" });
    expect(got.properties?.nextHopType).toBe("Internet");
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(
      "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.Network/routeTables/testrt/routes/route1"
    );
  });

  test("routesCreateOrUpdate issues PUT with the route body", async () => {
    const { fetch, calls } = mockFetch(() => json(ROUTE_BODY, 201));
    const client = new OrchidClient({ fetch });
    const result = await client.routesCreateOrUpdate({ ...BASE, routeName: "route1", body: ROUTE_BODY });
    expect(result.properties?.addressPrefix).toBe("10.0.3.0/24");
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(ROUTE_BODY);
  });

  test("routesDelete returns the deleted route or undefined", async () => {
    const { fetch, calls } = mockFetch(() => json(ROUTE_BODY, 200));
    const client = new OrchidClient({ fetch });
    const result = await client.routesDelete({ ...BASE, routeName: "route1" });
    expect(result).toEqual(ROUTE_BODY);
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(ROUTE_TABLE_BODY)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.routeTablesGet(BASE)).resolves.toEqual(ROUTE_TABLE_BODY);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 503, message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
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
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.routeTablesGet(BASE)).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.routesList(BASE)).rejects.toThrow("Malformed JSON response");
  });

  test("rejects missing path parameters, CRLF headers and unsupported protocols", () => {
    const badProtocol = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => badProtocol.buildUrl("/subscriptions/x/providers/Microsoft.Network/routeTables")).toThrow(
      "Unsupported protocol"
    );
    expect(() => new OrchidClient().routeTablesList({ subscriptionId: "", resourceGroupName: "rg1" })).toThrow(
      "Missing required path parameter"
    );
    expect(() => new OrchidClient({ accessToken: "bad\r\nInjected: 1" }).routeTablesGet(BASE)).toThrow(
      "Invalid CRLF sequence"
    );
  });

  test("blocks absolute and protocol-relative endpoint paths (SSRF guard)", () => {
    const client = new OrchidClient({ baseUrl: "https://management.azure.com" });
    expect(() => client.buildUrl("https://evil.example/steal")).toThrow("Invalid endpoint path");
    expect(() => client.buildUrl("//evil.example/steal")).toThrow("Invalid endpoint path");
    expect(() => client.buildUrl("/subscriptions/x\\..\\providers")).toThrow("Invalid endpoint path");
    expect(client.buildUrl("/subscriptions/x/providers/Microsoft.Network/routeTables").origin).toBe(
      "https://management.azure.com"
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
    await expect(client.routeTablesListAll({ subscriptionId: "subid" }, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(10);
    expect(new Set(keys).size).toBe(10);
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

  test("route_tables_list_all handler executes the SDK call", async () => {
    const payload = { value: [ROUTE_TABLE_BODY] };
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

  test("route_tables_get validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ code: 401, message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("route_tables_get", { subscriptionId: "subid" });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("route_tables_get", BASE);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("route_tables_update_tags and routes_create_or_update forward bodies", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/routes/route1") ? json(ROUTE_BODY) : json(ROUTE_TABLE_BODY)
    );
    const server = createMcpServer(new OrchidClient({ fetch }));
    const patched = await server.callTool("route_tables_update_tags", { ...BASE, tags: { env: "test" } });
    expect(patched.isError).toBeUndefined();
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ tags: { env: "test" } });
    const created = await server.callTool("routes_create_or_update", {
      ...BASE,
      routeName: "route1",
      route: ROUTE_BODY,
    });
    expect(created.isError).toBeUndefined();
    expect(created.content[0]?.text).toBe(JSON.stringify(ROUTE_BODY));
  });

  test("route_tables_delete handler serializes the empty result and lists tools", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("route_tables_delete", BASE);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
    expect(calls[0]?.method).toBe("DELETE");
    expect(server.listTools()).toHaveLength(10);
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
  });
});
