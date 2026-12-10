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

const SUB = "0000-1111-2222";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS).toHaveLength(9);
    const keys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`);
    expect(keys).toContain("GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/routeTables");
    expect(keys).toContain("PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeTables/{routeTableName}/routes/{routeName}");
    expect(new Set(keys).size).toBe(9);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listAllRouteTables hits the subscription route and sends api-version", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [{ name: "rt1" }] }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB });
    const result = await client.listAllRouteTables();
    expect(result.value?.[0]?.name).toBe("rt1");
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(`/subscriptions/${SUB}/providers/Microsoft.Network/routeTables`);
    expect(url.searchParams.get("api-version")).toBe("2016-12-01");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("listRouteTables encodes the resource group and listRoutes targets the routes path", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch, subscriptionId: SUB });
    await client.listRouteTables("my rg/../x");
    await client.listRoutes("rg", "rt");
    const first = new URL(calls[0]?.url ?? "");
    expect(first.pathname).toBe(
      `/subscriptions/${SUB}/resourceGroups/my%20rg%2F..%2Fx/providers/Microsoft.Network/routeTables`
    );
    const second = new URL(calls[1]?.url ?? "");
    expect(second.pathname).toBe(
      `/subscriptions/${SUB}/resourceGroups/rg/providers/Microsoft.Network/routeTables/rt/routes`
    );
  });

  test("getRouteTable forwards $expand and the bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "rt", location: "westus" }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB, accessToken: "secret-token" });
    const table = await client.getRouteTable("rg", "rt", "subnets");
    expect(table.location).toBe("westus");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("$expand")).toBe("subnets");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer secret-token");
  });

  test("createOrUpdateRouteTable PUTs a JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "rt-new" }, 201));
    const client = new OrchidClient({ fetch, subscriptionId: SUB });
    const created = await client.createOrUpdateRouteTable("rg", "rt-new", {
      location: "westus",
      properties: { routes: [] },
    });
    expect(created.name).toBe("rt-new");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ location: "westus", properties: { routes: [] } });
  });

  test("delete operations resolve on 204 empty bodies", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB });
    await expect(client.deleteRouteTable("rg", "rt")).resolves.toBeUndefined();
    await expect(client.deleteRoute("rg", "rt", "r1")).resolves.toBeUndefined();
    expect(calls.map((c) => c.method)).toEqual(["DELETE", "DELETE"]);
    expect(new URL(calls[1]?.url ?? "").pathname.endsWith("/routes/r1")).toBe(true);
  });

  test("getRoute and createOrUpdateRoute map to the route resource", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ name: "r1", properties: { nextHopType: "None" } })
        : json({ name: "r2", properties: { nextHopType: "Internet" } }, 201)
    );
    const client = new OrchidClient({ fetch, subscriptionId: SUB });
    const fetched = await client.getRoute("rg", "rt", "r1");
    const created = await client.createOrUpdateRoute("rg", "rt", "r2", {
      properties: { nextHopType: "Internet", addressPrefix: "0.0.0.0/0" },
    });
    expect(fetched.properties?.nextHopType).toBe("None");
    expect(created.properties?.nextHopType).toBe("Internet");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUB}/resourceGroups/rg/providers/Microsoft.Network/routeTables/rt/routes/r1`
    );
    expect(calls[1]?.method).toBe("PUT");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, subscriptionId: SUB, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listAllRouteTables()).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, subscriptionId: SUB, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listAllRouteTables().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const client = new OrchidClient({ fetch, subscriptionId: SUB, maxRetries: 3 });
    await expect(client.getRouteTable("rg", "rt")).rejects.toThrow("HTTP 401");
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
    await expect(client.listAllRouteTables(undefined, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects missing subscription id and cross-origin base URLs", async () => {
    const client = new OrchidClient({});
    await expect(client.listAllRouteTables()).rejects.toThrow("subscriptionId is required");
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/x")).toThrow(
      "Unsupported protocol"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(MCP_TOOLS).toHaveLength(9);
    expect(new Set(keys).size).toBe(9);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("route_tables_list handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ value: [{ name: "rt" }] }));
    const tools = createMcpTools(new OrchidClient({ fetch, subscriptionId: SUB }));
    const tool = tools.find((entry) => entry.name === "route_tables_list");
    if (!tool) {
      throw new Error("route_tables_list tool missing");
    }
    const result = await tool.handler({ resourceGroupName: "rg" });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({ value: [{ name: "rt" }] });
  });

  test("handlers validate input and report HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB, maxRetries: 0 }));
    const invalid = await server.callTool("routes_get", { resourceGroupName: "rg" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("routes_get", { resourceGroupName: "rg", routeTableName: "rt", routeName: "r" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("routes_create_or_update forwards the validated body", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "r9" }, 201));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB }));
    const result = await server.callTool("routes_create_or_update", {
      resourceGroupName: "rg",
      routeTableName: "rt",
      routeName: "r9",
      body: { properties: { nextHopType: "None" } },
    });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ properties: { nextHopType: "None" } });
    const rejected = await server.callTool("routes_create_or_update", {
      resourceGroupName: "rg",
      routeTableName: "rt",
      routeName: "r9",
      body: { properties: { nextHopType: "Nowhere" } },
    });
    expect(rejected.isError).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(9);
  });
});
