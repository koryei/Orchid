import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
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

const SUB = "subid";
const RG = "rg1";
const TABLE = "testrt";
const ROUTE = "route1";
const TABLE_PATH = `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.Network/routeTables/${TABLE}`;

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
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
    expect(new Set(keys).size).toBe(10);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listAllRouteTables calls the subscription scope with api-version", async () => {
    const payload = { value: [{ name: TABLE }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch, token: "tok" });
    const result = await client.listAllRouteTables({ subscriptionId: SUB });
    expect(result).toEqual(payload);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`/subscriptions/${SUB}/providers/Microsoft.Network/routeTables`);
    expect(url.searchParams.get("api-version")).toBe("2018-10-01");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer tok");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getRouteTable expands path params and forwards $expand", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: TABLE, location: "westus" }));
    const client = createClient({ fetch, apiVersion: "2020-01-01" });
    const table = await client.getRouteTable({
      subscriptionId: SUB,
      resourceGroupName: RG,
      routeTableName: TABLE,
      expand: "routes",
    });
    expect(table.name).toBe(TABLE);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(TABLE_PATH);
    expect(url.searchParams.get("$expand")).toBe("routes");
    expect(url.searchParams.get("api-version")).toBe("2020-01-01");
  });

  test("createOrUpdateRouteTable sends a JSON PUT body", async () => {
    const body = { location: "westus", properties: { disableBgpRoutePropagation: true } };
    const { fetch, calls } = mockFetch(() => json({ ...body, name: TABLE }, 201));
    const client = new OrchidClient({ fetch });
    const created = await client.createOrUpdateRouteTable(
      { subscriptionId: SUB, resourceGroupName: RG, routeTableName: TABLE },
      body
    );
    expect(created.name).toBe(TABLE);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);
  });

  test("updateRouteTableTags patches tags", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: TABLE, tags: { tag1: "value1" } }));
    const client = new OrchidClient({ fetch });
    const updated = await client.updateRouteTableTags(
      { subscriptionId: SUB, resourceGroupName: RG, routeTableName: TABLE },
      { tags: { tag1: "value1" } }
    );
    expect(updated.tags).toEqual({ tag1: "value1" });
    expect(calls[0]?.method).toBe("PATCH");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ tags: { tag1: "value1" } });
  });

  test("deleteRouteTable resolves on an empty 204 response", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await expect(
      client.deleteRouteTable({ subscriptionId: SUB, resourceGroupName: RG, routeTableName: TABLE })
    ).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(TABLE_PATH);
  });

  test("listRoutes and getRoute hit the nested route paths", async () => {
    const { fetch, calls } = mockFetch((url) =>
      json(url.pathname.endsWith(`/routes/${ROUTE}`) ? { name: ROUTE } : { value: [{ name: ROUTE }] })
    );
    const client = new OrchidClient({ fetch });
    const list = await client.listRoutes({
      subscriptionId: SUB,
      resourceGroupName: RG,
      routeTableName: TABLE,
    });
    expect(list.value).toHaveLength(1);
    const single = await client.getRoute({
      subscriptionId: SUB,
      resourceGroupName: RG,
      routeTableName: TABLE,
      routeName: ROUTE,
    });
    expect(single.name).toBe(ROUTE);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${TABLE_PATH}/routes`);
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(`${TABLE_PATH}/routes/${ROUTE}`);
  });

  test("createOrUpdateRoute and deleteRoute use PUT and DELETE", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "DELETE" ? new Response(null, { status: 200 }) : json({ name: ROUTE })
    );
    const client = new OrchidClient({ fetch });
    const scope = {
      subscriptionId: SUB,
      resourceGroupName: RG,
      routeTableName: TABLE,
      routeName: ROUTE,
    };
    const route = await client.createOrUpdateRoute(scope, {
      properties: { addressPrefix: "10.0.3.0/24", nextHopType: "Internet" },
    });
    expect(route.name).toBe(ROUTE);
    await client.deleteRoute(scope);
    expect(calls.map((call) => call.method)).toEqual(["PUT", "DELETE"]);
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(
      client.listRouteTables({ subscriptionId: SUB, resourceGroupName: RG })
    ).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("surfaces ApiError after exhausting 503 retries", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listRouteTables({ subscriptionId: SUB, resourceGroupName: RG }).catch(
      (err: unknown) => err
    );
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 4xx errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getRouteTable({ subscriptionId: SUB, resourceGroupName: RG, routeTableName: TABLE })).rejects.toThrow(
      "HTTP 401"
    );
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listRoutes({ subscriptionId: SUB, resourceGroupName: RG, routeTableName: TABLE })).rejects.toThrow(
      "Malformed JSON response"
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
      client.listAllRouteTables({ subscriptionId: SUB }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and missing path params", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/anything")).toThrow("Unsupported protocol");
    const safe = new OrchidClient();
    expect(() => safe.expandPath("/subscriptions/{subscriptionId}", {})).toThrow(
      "Missing path parameter: subscriptionId"
    );
    expect(safe.expandPath("/a/{b}", { b: "x y" })).toBe("/a/x%20y");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys).size).toBe(10);
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("route_tables_list handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [{ name: TABLE }] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "route_tables_list");
    if (!tool) {
      throw new Error("route_tables_list tool missing");
    }
    const result = await tool.handler({ subscriptionId: SUB, resourceGroupName: RG });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify({ value: [{ name: TABLE }] }));
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.Network/routeTables`
    );
  });

  test("route_tables_create_or_update validates input and sends the body", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: TABLE }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("route_tables_create_or_update", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      routeTableName: TABLE,
    });
    expect(invalid.isError).toBe(true);
    const ok = await server.callTool("route_tables_create_or_update", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      routeTableName: TABLE,
      body: { location: "westus" },
    });
    expect(ok.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ location: "westus" });
  });

  test("routes_get reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "not found" }, 404));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const failure = await server.callTool("routes_get", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      routeTableName: TABLE,
      routeName: ROUTE,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("delete tools return an OK acknowledgement", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("route_tables_delete", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      routeTableName: TABLE,
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("OK");
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("unknown tools return an error result and listTools matches MCP_TOOLS", () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    expect(server.listTools()).toHaveLength(10);
    return server.callTool("does_not_exist", {}).then((result) => {
      expect(result.isError).toBe(true);
    });
  });
});
