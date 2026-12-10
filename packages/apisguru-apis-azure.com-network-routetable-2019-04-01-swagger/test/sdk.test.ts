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
const RT = "testrt";

describe("SDK endpoint manifest", () => {
  test("covers all 10 OpenAPI operations", () => {
    expect(SDK_ENDPOINTS).toHaveLength(10);
    expect(new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).size).toBe(10);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient route tables", () => {
  test("listAllRouteTables hits the subscription collection with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB });
    const result = await client.listAllRouteTables();
    expect(result).toEqual({ value: [] });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`/subscriptions/${SUB}/providers/Microsoft.Network/routeTables`);
    expect(url.searchParams.get("api-version")).toBe("2019-04-01");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("listRouteTables forwards $expand and the bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [{ name: RT }] }));
    const client = createClient({ fetch, subscriptionId: SUB, accessToken: "tok" });
    const result = await client.listRouteTables(RG, { expand: "subnets" });
    expect(result.value?.[0]?.name).toBe(RT);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.Network/routeTables`);
    expect(url.searchParams.get("$expand")).toBe("subnets");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer tok");
  });

  test("getRouteTable resolves the path template", async () => {
    const table: RouteTable = { name: RT, location: "westus" };
    const { fetch, calls } = mockFetch(() => json(table));
    const client = new OrchidClient({ fetch, subscriptionId: SUB });
    await expect(client.getRouteTable(RG, RT)).resolves.toEqual(table);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.Network/routeTables/${RT}`
    );
  });

  test("createOrUpdateRouteTable sends a JSON PUT body", async () => {
    const payload: RouteTable = { location: "westus", tags: { env: "prod" } };
    const { fetch, calls } = mockFetch(() => json({ ...payload, name: RT }, 201));
    const client = new OrchidClient({ fetch, subscriptionId: SUB });
    const created = await client.createOrUpdateRouteTable(RG, RT, payload);
    expect(created.name).toBe(RT);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(payload);
  });

  test("updateRouteTableTags PATCHes a tags object", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: RT, tags: { tag1: "value1" } }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB });
    const updated = await client.updateRouteTableTags(RG, RT, { tag1: "value1" });
    expect(updated.tags).toEqual({ tag1: "value1" });
    expect(calls[0]?.method).toBe("PATCH");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ tags: { tag1: "value1" } });
  });

  test("deleteRouteTable resolves on 200 with no body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB });
    await expect(client.deleteRouteTable(RG, RT)).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });
});

describe("OrchidClient routes", () => {
  test("listRoutes and getRoute target nested paths", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [{ name: "route1" }] }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB });
    const list = await client.listRoutes(RG, RT);
    expect(list.value?.[0]?.name).toBe("route1");
    await client.getRoute(RG, RT, "route1");
    const base = `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.Network/routeTables/${RT}/routes`;
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(base);
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(`${base}/route1`);
  });

  test("createOrUpdateRoute and deleteRoute work end to end", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ name: "route1", properties: { nextHopType: "Internet" } }) : new Response(null, { status: 204 })
    );
    const client = new OrchidClient({ fetch, subscriptionId: SUB });
    const route = await client.createOrUpdateRoute(RG, RT, "route1", {
      properties: { addressPrefix: "10.0.3.0/24", nextHopType: "Internet" },
    });
    expect(route.properties?.nextHopType).toBe("Internet");
    await expect(client.deleteRoute(RG, RT, "route1")).resolves.toBeUndefined();
    expect(calls.map((c) => c.method)).toEqual(["PUT", "DELETE"]);
  });
});

describe("OrchidClient resilience and safety", () => {
  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, subscriptionId: SUB, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listAllRouteTables()).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("surfaces ApiError after exhausting 503 retries", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, subscriptionId: SUB, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listRouteTables(RG).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "bad token" }, 401));
    const client = new OrchidClient({ fetch, subscriptionId: SUB, maxRetries: 3 });
    await expect(client.getRouteTable(RG, RT)).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB, maxRetries: 0 });
    await expect(client.listAllRouteTables()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, subscriptionId: SUB, maxRetries: 0 });
    await expect(client.listAllRouteTables({ signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("blocks path traversal and unsupported protocols", () => {
    const client = new OrchidClient({ subscriptionId: SUB });
    expect(() => client.getRouteTable("..", RT)).toThrow("Unsafe path parameter");
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/x")).toThrow("Unsupported protocol");
  });

  test("requires a subscription id", () => {
    const client = new OrchidClient({});
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}", {})).toThrow(
      "Missing required path parameter: subscriptionId"
    );
  });

  test("sanitizes CRLF in custom headers", async () => {
    const { fetch } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB, headers: { "X-Bad": "a\r\nb" } });
    await expect(client.listAllRouteTables()).rejects.toThrow("Invalid CRLF sequence in header value");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(10);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys).size).toBe(10);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("routes_list handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ value: [{ name: "route1" }] }));
    const tools = createMcpTools(new OrchidClient({ fetch, subscriptionId: SUB }));
    const tool = tools.find((entry) => entry.name === "routes_list");
    if (!tool) {
      throw new Error("routes_list tool missing");
    }
    const result = await tool.handler({ resourceGroupName: RG, routeTableName: RT });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({ value: [{ name: "route1" }] });
  });

  test("route_tables_update_tags validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ message: "forbidden" }, 403));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB }));
    const invalid = await server.callTool("route_tables_update_tags", { resourceGroupName: RG, routeTableName: RT });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("route_tables_update_tags", {
      resourceGroupName: RG,
      routeTableName: RT,
      tags: { a: "b" },
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("route_tables_create_or_update sends the body and returns the resource", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: RT, location: "westus" }));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB }));
    const result = await server.callTool("route_tables_create_or_update", {
      resourceGroupName: RG,
      routeTableName: RT,
      body: { location: "westus" },
    });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({ name: RT, location: "westus" });
    expect(calls[0]?.method).toBe("PUT");
  });

  test("delete tools report a status summary", async () => {
    const { fetch } = mockFetch(() => new Response(null, { status: 202 }));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB }));
    const table = await server.callTool("route_tables_delete", { resourceGroupName: RG, routeTableName: RT });
    expect(table.isError).toBeUndefined();
    expect(JSON.parse(table.content[0]?.text ?? "{}")).toEqual({ status: "deleted", routeTableName: RT });
    const route = await server.callTool("routes_delete", {
      resourceGroupName: RG,
      routeTableName: RT,
      routeName: "route1",
    });
    expect(JSON.parse(route.content[0]?.text ?? "{}")).toEqual({ status: "deleted", routeName: "route1" });
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(10);
  });
});
