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

const SUB = "subid";
const RG = "rg1";
const TABLE = "testrt";
const ROUTE = "route1";
const TABLE_BASE = `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.Network/routeTables`;
const TABLE_TEMPLATE = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeTables";
const ROUTE_TEMPLATE = `${TABLE_TEMPLATE}/{routeTableName}/routes/{routeName}`;

const sampleTable: RouteTable = {
  id: `${TABLE_BASE}/${TABLE}`,
  location: "westus",
  name: TABLE,
  type: "Microsoft.Network/routeTables",
  properties: { provisioningState: "Succeeded", routes: [] },
};

const sampleRoute: Route = {
  id: `${TABLE_BASE}/${TABLE}/routes/${ROUTE}`,
  name: ROUTE,
  properties: { addressPrefix: "10.0.3.0/24", nextHopType: "Internet", provisioningState: "Succeeded" },
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toHaveLength(10);
    expect(new Set(keys).size).toBe(10);
    expect(keys).toContain("GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/routeTables");
    expect(keys).toContain(`GET ${TABLE_TEMPLATE}`);
    expect(keys).toContain(`DELETE ${TABLE_TEMPLATE}/{routeTableName}`);
    expect(keys).toContain(`GET ${TABLE_TEMPLATE}/{routeTableName}`);
    expect(keys).toContain(`PATCH ${TABLE_TEMPLATE}/{routeTableName}`);
    expect(keys).toContain(`PUT ${TABLE_TEMPLATE}/{routeTableName}`);
    expect(keys).toContain(`GET ${TABLE_TEMPLATE}/{routeTableName}/routes`);
    expect(keys).toContain(`DELETE ${ROUTE_TEMPLATE}`);
    expect(keys).toContain(`GET ${ROUTE_TEMPLATE}`);
    expect(keys).toContain(`PUT ${ROUTE_TEMPLATE}`);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("routeTablesListAll hits the subscription path with api-version and bearer auth", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [sampleTable] }));
    const client = new OrchidClient({ fetch, accessToken: "token-1" });
    const result = await client.routeTablesListAll({ subscriptionId: SUB });
    expect(result.value).toEqual([sampleTable]);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(`/subscriptions/${SUB}/providers/Microsoft.Network/routeTables`);
    expect(url.searchParams.get("api-version")).toBe("2019-06-01");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("routeTablesList encodes path segments and honours the apiVersion override", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch, baseUrl: "https://example.test/root" });
    await client.routeTablesList({
      subscriptionId: SUB,
      resourceGroupName: "rg 1",
      routeTableName: TABLE,
      apiVersion: "2020-01-01",
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      `/root/subscriptions/${SUB}/resourceGroups/rg%201/providers/Microsoft.Network/routeTables`
    );
    expect(url.searchParams.get("api-version")).toBe("2020-01-01");
  });

  test("routeTablesGet forwards $expand and decodes the table", async () => {
    const { fetch, calls } = mockFetch(() => json(sampleTable));
    const client = new OrchidClient({ fetch });
    const table = await client.routeTablesGet({
      subscriptionId: SUB,
      resourceGroupName: RG,
      routeTableName: TABLE,
      expand: "subnets",
    });
    expect(table).toEqual(sampleTable);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`${TABLE_BASE}/${TABLE}`);
    expect(url.searchParams.get("$expand")).toBe("subnets");
  });

  test("routeTablesCreateOrUpdate sends a JSON PUT body and accepts 201", async () => {
    const { fetch, calls } = mockFetch(() => json(sampleTable, 201));
    const client = new OrchidClient({ fetch });
    const body: RouteTable = { location: "westus", tags: { env: "test" } };
    const created = await client.routeTablesCreateOrUpdate({
      subscriptionId: SUB,
      resourceGroupName: RG,
      routeTableName: TABLE,
      body,
    });
    expect(created).toEqual(sampleTable);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);
  });

  test("routeTablesUpdateTags sends PATCH and routeTablesDelete accepts 204 with no body", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ ...sampleTable, tags: { a: "b" } }) : new Response(null, { status: 204 })
    );
    const client = new OrchidClient({ fetch });
    const patched = await client.routeTablesUpdateTags({
      subscriptionId: SUB,
      resourceGroupName: RG,
      routeTableName: TABLE,
      body: { tags: { a: "b" } },
    });
    expect(patched.tags).toEqual({ a: "b" });
    await expect(
      client.routeTablesDelete({ subscriptionId: SUB, resourceGroupName: RG, routeTableName: TABLE })
    ).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[1]?.method).toBe("DELETE");
  });

  test("routesList, routesGet and routesCreateOrUpdate target the routes paths", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      json(call === 1 ? { value: [sampleRoute] } : sampleRoute, call === 3 ? 201 : 200)
    );
    const client = new OrchidClient({ fetch });
    const list = await client.routesList({ subscriptionId: SUB, resourceGroupName: RG, routeTableName: TABLE });
    expect(list.value).toEqual([sampleRoute]);
    await client.routesGet({
      subscriptionId: SUB,
      resourceGroupName: RG,
      routeTableName: TABLE,
      routeName: ROUTE,
    });
    await client.routesCreateOrUpdate({
      subscriptionId: SUB,
      resourceGroupName: RG,
      routeTableName: TABLE,
      routeName: ROUTE,
      body: { properties: { nextHopType: "None" } },
    });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${TABLE_BASE}/${TABLE}/routes`);
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(`${TABLE_BASE}/${TABLE}/routes/${ROUTE}`);
    expect(calls[2]?.method).toBe("PUT");
    expect(JSON.parse(calls[2]?.body ?? "{}")).toEqual({ properties: { nextHopType: "None" } });
  });

  test("routesDelete resolves on 202 accepted", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 202 }));
    const client = new OrchidClient({ fetch });
    await expect(
      client.routesDelete({ subscriptionId: SUB, resourceGroupName: RG, routeTableName: TABLE, routeName: ROUTE })
    ).resolves.toBeUndefined();
    expect(calls).toHaveLength(1);
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.routeTablesListAll({ subscriptionId: SUB })).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.routeTablesListAll({ subscriptionId: SUB }).catch((err: unknown) => err);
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
    await expect(client.routeTablesListAll({ subscriptionId: SUB })).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.routeTablesListAll({ subscriptionId: SUB })).rejects.toThrow("Malformed JSON response");
  });

  test("rejects path traversal in path parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch });
    await expect(
      client.routeTablesGet({ subscriptionId: SUB, resourceGroupName: "../../etc", routeTableName: TABLE })
    ).rejects.toThrow("Invalid path parameter resourceGroupName");
    expect(calls).toHaveLength(0);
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

  test("rejects unsupported protocols in the base URL", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/subscriptions")).toThrow("Unsupported protocol");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(10);
    expect(new Set(keys).size).toBe(10);
    expect(keys).toEqual(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("route_tables_get handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(sampleTable));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "route_tables_get");
    if (!tool) {
      throw new Error("route_tables_get tool missing");
    }
    const result = await tool.handler({ subscriptionId: SUB, resourceGroupName: RG, routeTableName: TABLE });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual(sampleTable);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${TABLE_BASE}/${TABLE}`);
  });

  test("route_tables_update_tags handler patches tags and validates input", async () => {
    const { fetch, calls } = mockFetch(() => json({ ...sampleTable, tags: { env: "prod" } }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("route_tables_update_tags", { resourceGroupName: RG });
    expect(invalid.isError).toBe(true);
    const ok = await server.callTool("route_tables_update_tags", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      routeTableName: TABLE,
      tags: { env: "prod" },
    });
    expect(ok.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PATCH");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ tags: { env: "prod" } });
  });

  test("handlers report HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const failure = await server.callTool("route_tables_list_all", { subscriptionId: SUB });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("routes_create_or_update handler sends the route body", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: ROUTE }, 201));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("routes_create_or_update", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      routeTableName: TABLE,
      routeName: ROUTE,
      body: { properties: { addressPrefix: "10.0.0.0/16", nextHopType: "VnetLocal" } },
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${TABLE_BASE}/${TABLE}/routes/${ROUTE}`);
  });

  test("unknown tools return an error result and listTools mirrors the catalogue", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(10);
  });
});
