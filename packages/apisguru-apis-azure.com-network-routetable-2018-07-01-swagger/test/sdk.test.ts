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

const routeTable: RouteTable = {
  id: "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.Network/routeTables/testrt",
  name: "testrt",
  location: "westus",
  type: "Microsoft.Network/routeTables",
  properties: { provisioningState: "Succeeded", routes: [] },
};

describe("SDK endpoint manifest", () => {
  test("covers all ten OpenAPI operations", () => {
    expect(SDK_ENDPOINTS).toHaveLength(10);
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toContain("GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/routeTables");
    expect(keys).toContain(
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeTables/{routeTableName}/routes/{routeName}"
    );
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient route tables", () => {
  test("listAllRouteTables hits the subscription path with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [routeTable] }));
    const client = new OrchidClient({ fetch });
    const result = await client.listAllRouteTables("subid");
    expect(result.value).toEqual([routeTable]);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/subscriptions/subid/providers/Microsoft.Network/routeTables");
    expect(url.searchParams.get("api-version")).toBe("2018-07-01");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("listRouteTables encodes the resource group", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch });
    await client.listRouteTables("subid", "rg 1");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/subid/resourceGroups/rg%201/providers/Microsoft.Network/routeTables"
    );
  });

  test("getRouteTable forwards the $expand query parameter", async () => {
    const { fetch, calls } = mockFetch(() => json(routeTable));
    const client = new OrchidClient({ fetch, apiVersion: "2020-01-01" });
    const table = await client.getRouteTable("subid", "rg1", "testrt", { expand: "routes" });
    expect(table.name).toBe("testrt");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.Network/routeTables/testrt"
    );
    expect(url.searchParams.get("$expand")).toBe("routes");
    expect(url.searchParams.get("api-version")).toBe("2020-01-01");
  });

  test("createOrUpdateRouteTable sends a JSON PUT body", async () => {
    const { fetch, calls } = mockFetch(() => json(routeTable, 201));
    const client = new OrchidClient({ fetch });
    const created = await client.createOrUpdateRouteTable("subid", "rg1", "testrt", routeTable);
    expect(created).toEqual(routeTable);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(routeTable);
  });

  test("updateRouteTableTags uses PATCH with the tags object", async () => {
    const { fetch, calls } = mockFetch(() => json({ ...routeTable, tags: { tag1: "value1" } }));
    const client = new OrchidClient({ fetch });
    const updated = await client.updateRouteTableTags("subid", "rg1", "testrt", {
      tags: { tag1: "value1" },
    });
    expect(updated.tags).toEqual({ tag1: "value1" });
    expect(calls[0]?.method).toBe("PATCH");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ tags: { tag1: "value1" } });
  });

  test("deleteRouteTable resolves on 204 with an empty body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await expect(client.deleteRouteTable("subid", "rg1", "testrt")).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });
});

describe("OrchidClient routes", () => {
  test("listRoutes and getRoute target the nested routes paths", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/route1")
        ? json({ name: "route1", properties: { nextHopType: "Internet" } })
        : json({ value: [] })
    );
    const client = new OrchidClient({ fetch });
    await client.listRoutes("subid", "rg1", "testrt");
    const route = await client.getRoute("subid", "rg1", "testrt", "route1");
    expect(route.name).toBe("route1");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.Network/routeTables/testrt/routes"
    );
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(
      "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.Network/routeTables/testrt/routes/route1"
    );
  });

  test("createOrUpdateRoute and deleteRoute wire method and body", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "route1" }, 201));
    const client = new OrchidClient({ fetch });
    await client.createOrUpdateRoute("subid", "rg1", "testrt", "route1", {
      properties: { addressPrefix: "10.0.3.0/24", nextHopType: "VirtualNetworkGateway" },
    });
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.body).toContain("10.0.3.0/24");

    const deletes = mockFetch(() => new Response(null, { status: 200 }));
    const deleting = new OrchidClient({ fetch: deletes.fetch });
    await deleting.deleteRoute("subid", "rg1", "testrt", "route1");
    expect(deletes.calls[0]?.method).toBe("DELETE");
    expect(new URL(deletes.calls[0]?.url ?? "").pathname).toContain("/routes/route1");
  });
});

describe("OrchidClient resilience", () => {
  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(routeTable)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getRouteTable("subid", "rg1", "testrt")).resolves.toEqual(routeTable);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listRoutes("subid", "rg1", "testrt").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 404 client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "missing" }, 404));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getRoute("subid", "rg1", "testrt", "nope")).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listRouteTables("subid", "rg1")).rejects.toThrow("Malformed JSON response");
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
      client.listAllRouteTables("subid", { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and CRLF header injection", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/subscriptions/subid/providers/Microsoft.Network/routeTables")).toThrow(
      "Unsupported protocol"
    );
    const injecting = new OrchidClient({ headers: { "x-test": "a\r\nb" }, fetch: mockFetch(() => json({})).fetch });
    return expect(injecting.listAllRouteTables("subid")).rejects.toThrow("Invalid CRLF sequence");
  });

  test("requires every path parameter to be present", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await expect(client.getRouteTable("subid", "", "testrt")).rejects.toThrow("Missing path parameter");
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
    const { fetch, calls } = mockFetch(() => json({ value: [{ name: "route1" }] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "routes_list");
    if (!tool) {
      throw new Error("routes_list tool missing");
    }
    const result = await tool.handler({
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      routeTableName: "testrt",
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"value\":[{\"name\":\"route1\"}]}");
    expect(calls).toHaveLength(1);
  });

  test("route_tables_create_or_update validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ message: "forbidden" }, 403));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("route_tables_create_or_update", {
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      routeTableName: "testrt",
      body: { properties: { routes: "not-an-array" } },
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("route_tables_create_or_update", {
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      routeTableName: "testrt",
      body: { location: "westus" },
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("route_tables_delete confirms deletion and unknown tools fail", async () => {
    const { fetch } = mockFetch(() => new Response(null, { status: 200 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const deleted = await server.callTool("route_tables_delete", {
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      routeTableName: "testrt",
    });
    expect(deleted.isError).toBeUndefined();
    expect(deleted.content[0]?.text).toBe("{\"deleted\":\"testrt\"}");
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(10);
  });

  test("routes_get handler returns the route payload", async () => {
    const { fetch } = mockFetch(() => json({ name: "route1", properties: { nextHopType: "None" } }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("routes_get", {
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      routeTableName: "testrt",
      routeName: "route1",
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toContain("route1");
  });
});
