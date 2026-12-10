import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";
import {
  RG,
  RG_TABLES_PATH,
  ROUTE,
  ROUTE_NAME,
  ROUTE_PARAMS,
  ROUTE_PATH,
  ROUTES,
  ROUTES_PATH,
  SUB_ID,
  SUB_TABLES_PATH,
  TABLE_NAME,
  TABLE_PARAMS,
  TABLE_PATH,
  TAGS_BODY,
  TABLES,
} from "./fixtures";

interface Recorded {
  url: URL;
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
      url,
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

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation with a unique operationId", () => {
    expect(SDK_ENDPOINTS).toHaveLength(10);
    const ids = new Set(SDK_ENDPOINTS.map((entry) => entry.operationId));
    expect(ids.size).toBe(SDK_ENDPOINTS.length);
    const keys = new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    expect(keys.size).toBe(SDK_ENDPOINTS.length);
    for (const operationId of [
      "RouteTables_ListAll",
      "RouteTables_List",
      "RouteTables_Delete",
      "RouteTables_Get",
      "RouteTables_UpdateTags",
      "RouteTables_CreateOrUpdate",
      "Routes_List",
      "Routes_Delete",
      "Routes_Get",
      "Routes_CreateOrUpdate",
    ]) {
      expect(ids.has(operationId)).toBe(true);
    }
  });
});

describe("OrchidClient", () => {
  test("routeTablesListAll hits the subscription scoped path with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json(TABLES));
    const client = new OrchidClient({ fetch, accessToken: "token-123" });
    const result = await client.routeTablesListAll({ subscriptionId: SUB_ID });
    expect(result).toEqual(TABLES);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url.origin).toBe("https://management.azure.com");
    expect(calls[0]?.url.pathname).toBe(SUB_TABLES_PATH);
    expect(calls[0]?.url.searchParams.get("api-version")).toBe("2019-02-01");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
  });

  test("routeTablesList interpolates the resource group", async () => {
    const { fetch, calls } = mockFetch(() => json(TABLES));
    const client = createClient({ fetch });
    const result = await client.routeTablesList({ subscriptionId: SUB_ID, resourceGroupName: RG });
    expect(result.value?.[0]?.name).toBe(TABLE_NAME);
    expect(calls[0]?.url.pathname).toBe(RG_TABLES_PATH);
  });

  test("routeTablesGet forwards $expand and routeTablesDelete uses DELETE", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "DELETE" ? new Response(null, { status: 204 }) : json(TABLES.value?.[0])
    );
    const client = new OrchidClient({ fetch, baseUrl: "https://management.azure.com/" });
    const table = await client.routeTablesGet(TABLE_PARAMS, "subnets");
    expect(table.name).toBe(TABLE_NAME);
    expect(calls[0]?.url.searchParams.get("$expand")).toBe("subnets");
    const deleted = await client.routeTablesDelete(TABLE_PARAMS);
    expect(deleted).toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["GET", "DELETE"]);
    expect(calls.map((call) => call.url.pathname)).toEqual([TABLE_PATH, TABLE_PATH]);
  });

  test("routeTablesCreateOrUpdate uses PUT and routeTablesUpdateTags uses PATCH with bodies", async () => {
    const { fetch, calls } = mockFetch(() => json(TABLES.value?.[0], 201));
    const client = new OrchidClient({ fetch });
    const created = await client.routeTablesCreateOrUpdate(TABLE_PARAMS, { location: "westus" });
    expect(created.name).toBe(TABLE_NAME);
    const patched = await client.routeTablesUpdateTags(TABLE_PARAMS, TAGS_BODY);
    expect(patched.name).toBe(TABLE_NAME);
    expect(calls.map((call) => call.method)).toEqual(["PUT", "PATCH"]);
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual(TAGS_BODY);
  });

  test("routesList, routesGet, routesCreateOrUpdate and routesDelete hit route paths", async () => {
    const { fetch, calls } = mockFetch((url, init) => {
      if (init?.method === "DELETE") {
        return new Response(null, { status: 204 });
      }
      return url.pathname === ROUTES_PATH ? json(ROUTES) : json(ROUTE);
    });
    const client = new OrchidClient({ fetch });
    const listed = await client.routesList(TABLE_PARAMS);
    expect(listed.value).toHaveLength(1);
    const fetched = await client.routesGet(ROUTE_PARAMS);
    expect(fetched.name).toBe(ROUTE_NAME);
    const created = await client.routesCreateOrUpdate(ROUTE_PARAMS, {
      properties: { addressPrefix: "10.0.3.0/24", nextHopType: "Internet" },
    });
    expect(created.properties?.nextHopType).toBe("VirtualNetworkGateway");
    await client.routesDelete(ROUTE_PARAMS);
    expect(calls.map((call) => `${call.method} ${call.url.pathname}`)).toEqual([
      `GET ${ROUTES_PATH}`,
      `GET ${ROUTE_PATH}`,
      `PUT ${ROUTE_PATH}`,
      `DELETE ${ROUTE_PATH}`,
    ]);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ code: "429", message: "slow down" }, 429, { "Retry-After": "0" }) : json(TABLES)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.routeTablesListAll({ subscriptionId: SUB_ID })).resolves.toEqual(TABLES);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "503", message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.routeTablesListAll({ subscriptionId: SUB_ID }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "503", message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 404 client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "NotFound", message: "not found" }, 404));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.routeTablesGet(TABLE_PARAMS)).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.routeTablesListAll({ subscriptionId: SUB_ID })).rejects.toThrow("Malformed JSON response");
  });

  test("blocks path traversal, missing params and non-http base URLs", () => {
    const client = new OrchidClient();
    expect(() =>
      client.buildUrl("/subscriptions/{subscriptionId}/providers/Microsoft.Network/routeTables", {
        subscriptionId: "../other",
      })
    ).toThrow("Unsafe path parameter");
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}/x")).toThrow("Missing required path parameter");
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl(SUB_TABLES_PATH)).toThrow(
      "Unsupported protocol"
    );
  });

  test("rejects CRLF header injection and aborts via caller signal", async () => {
    const clean = new OrchidClient({ headers: { "X-Test": "ok" } });
    expect(clean.buildUrl(SUB_TABLES_PATH).toString()).toContain(SUB_TABLES_PATH);

    const { fetch } = mockFetch(() => json(TABLES));
    const injected = new OrchidClient({ fetch, headers: { "X-Bad": "a\r\nb" } });
    await expect(injected.routeTablesListAll({ subscriptionId: SUB_ID })).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );

    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const abortingClient = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      abortingClient.routeTablesListAll({ subscriptionId: SUB_ID }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys)).toEqual(new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)));
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("route_tables_list_all handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(TABLES));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "route_tables_list_all");
    if (!tool) {
      throw new Error("route_tables_list_all tool missing");
    }
    const result = await tool.handler({ subscriptionId: SUB_ID });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(TABLES));
  });

  test("route_tables_get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ code: "NotFound", message: "not found" }, 404));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("route_tables_get", {
      ...TABLE_PARAMS,
      routeTableName: "bad/name",
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("route_tables_get", TABLE_PARAMS);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("route_tables_create_or_update and route_tables_delete round-trip through the SDK", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "DELETE" ? new Response(null, { status: 204 }) : json(TABLES.value?.[0])
    );
    const server = createMcpServer(new OrchidClient({ fetch }));
    const created = await server.callTool("route_tables_create_or_update", {
      ...TABLE_PARAMS,
      body: { location: "westus" },
    });
    expect(created.isError).toBeUndefined();
    expect(JSON.parse(created.content[0]?.text ?? "{}").name).toBe(TABLE_NAME);
    const deleted = await server.callTool("route_tables_delete", TABLE_PARAMS);
    expect(deleted.isError).toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["PUT", "DELETE"]);
  });

  test("route tools reach their endpoints through the MCP handlers", async () => {
    const { fetch, calls } = mockFetch((url, init) =>
      init?.method === "DELETE" ? new Response(null, { status: 204 }) : url.pathname === ROUTES_PATH ? json(ROUTES) : json(ROUTE)
    );
    const server = createMcpServer(new OrchidClient({ fetch }));
    const listed = await server.callTool("routes_list", TABLE_PARAMS);
    expect(listed.isError).toBeUndefined();
    const fetched = await server.callTool("routes_get", ROUTE_PARAMS);
    expect(fetched.isError).toBeUndefined();
    expect(JSON.parse(fetched.content[0]?.text ?? "{}").name).toBe(ROUTE_NAME);
    const created = await server.callTool("routes_create_or_update", {
      ...ROUTE_PARAMS,
      body: { properties: { nextHopType: "None" } },
    });
    expect(created.isError).toBeUndefined();
    const deleted = await server.callTool("routes_delete", ROUTE_PARAMS);
    expect(deleted.isError).toBeUndefined();
    expect(calls).toHaveLength(4);
  });

  test("unknown tools return an error result and listTools enumerates every endpoint", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
