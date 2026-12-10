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

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS).toHaveLength(10);
    const keys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`);
    expect(new Set(keys).size).toBe(10);
    expect(keys).toContain(
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/ExpressRoutePorts"
    );
    expect(keys).toContain(
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/ExpressRoutePorts/{expressRoutePortName}"
    );
    expect(keys).toContain(
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/ExpressRoutePorts/{expressRoutePortName}/links/{linkName}"
    );
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listExpressRoutePorts hits the subscription path with api-version", async () => {
    const payload = { value: [{ id: "port1", name: "portName" }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.listExpressRoutePorts({ subscriptionId: SUB });
    expect(result).toEqual(payload);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(
      "/subscriptions/subid/providers/Microsoft.Network/ExpressRoutePorts"
    );
    expect(url.searchParams.get("api-version")).toBe("2019-07-01");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getExpressRoutePortsLocation encodes the location name", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "locationName" }));
    const client = createClient({ fetch });
    await client.getExpressRoutePortsLocation({ subscriptionId: SUB, locationName: "west us" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/subid/providers/Microsoft.Network/ExpressRoutePortsLocations/west%20us"
    );
  });

  test("listExpressRoutePortsByResourceGroup builds the nested resource-group path", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch });
    await client.listExpressRoutePortsByResourceGroup({ subscriptionId: SUB, resourceGroupName: "rg1" });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.Network/ExpressRoutePorts"
    );
  });

  test("deleteExpressRoutePort issues DELETE and tolerates an empty body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    const result = await client.deleteExpressRoutePort({
      subscriptionId: SUB,
      resourceGroupName: "rg1",
      expressRoutePortName: "portName",
    });
    expect(result).toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.Network/ExpressRoutePorts/portName"
    );
  });

  test("updateExpressRoutePortTags sends a JSON PATCH body", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "portName", tags: { env: "prod" } }));
    const client = new OrchidClient({ fetch });
    const result = await client.updateExpressRoutePortTags(
      { subscriptionId: SUB, resourceGroupName: "rg1", expressRoutePortName: "portName" },
      { tags: { env: "prod" } }
    );
    expect(result.tags).toEqual({ env: "prod" });
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ tags: { env: "prod" } });
  });

  test("createOrUpdateExpressRoutePort sends the full resource on PUT", async () => {
    const body = {
      location: "westus",
      properties: { bandwidthInGbps: 100, encapsulation: "QinQ" as const, peeringLocation: "loc" },
    };
    const { fetch, calls } = mockFetch(() => json({ ...body, name: "portName" }, 201));
    const client = new OrchidClient({ fetch });
    const result = await client.createOrUpdateExpressRoutePort(
      { subscriptionId: SUB, resourceGroupName: "rg1", expressRoutePortName: "portName" },
      body
    );
    expect(result.name).toBe("portName");
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);
  });

  test("listExpressRouteLinks and getExpressRouteLink reach the link sub-resources", async () => {
    const { fetch, calls } = mockFetch((url) =>
      json(url.pathname.endsWith("/links") ? { value: [{ name: "link1" }] } : { name: "link1" })
    );
    const client = new OrchidClient({ fetch });
    const base = { subscriptionId: SUB, resourceGroupName: "rg1", expressRoutePortName: "portName" };
    const list = await client.listExpressRouteLinks(base);
    expect(list.value).toEqual([{ name: "link1" }]);
    const single = await client.getExpressRouteLink({ ...base, linkName: "link1" });
    expect(single.name).toBe("link1");
    expect(new URL(calls[1]?.url ?? "").pathname.endsWith("/links/link1")).toBe(true);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listExpressRoutePorts({ subscriptionId: SUB })).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listExpressRoutePorts({ subscriptionId: SUB }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "forbidden" }, 403));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(
      client.getExpressRoutePort({ subscriptionId: SUB, resourceGroupName: "rg1", expressRoutePortName: "p" })
    ).rejects.toThrow("HTTP 403");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listExpressRoutePorts({ subscriptionId: SUB })).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("rejects path traversal, missing parameters and non-http base URLs", () => {
    const client = new OrchidClient();
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}/x", { subscriptionId: ".." })).toThrow(
      "Invalid path parameter"
    );
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}/x", {})).toThrow(
      "Missing path parameter"
    );
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/x")).toThrow(
      "Unsupported protocol"
    );
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.listExpressRoutePorts({ subscriptionId: SUB }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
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

  test("list tool handler executes the SDK call and returns text content", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [{ name: "portName" }] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "express_route_ports_list");
    if (!tool) {
      throw new Error("express_route_ports_list tool missing");
    }
    const result = await tool.handler({ subscriptionId: SUB });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({ value: [{ name: "portName" }] });
    expect(calls).toHaveLength(1);
  });

  test("link tool validates input and reports HTTP failures as tool errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "not found" }, 404));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("express_route_links_get", {
      subscriptionId: SUB,
      resourceGroupName: "rg1",
      expressRoutePortName: "portName",
    });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const failure = await server.callTool("express_route_links_get", {
      subscriptionId: SUB,
      resourceGroupName: "rg1",
      expressRoutePortName: "portName",
      linkName: "link1",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("create_or_update handler forwards the resource body", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "portName" }, 201));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("express_route_ports_create_or_update", {
      subscriptionId: SUB,
      resourceGroupName: "rg1",
      expressRoutePortName: "portName",
      body: { location: "westus", properties: { bandwidthInGbps: 100 } },
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      location: "westus",
      properties: { bandwidthInGbps: 100 },
    });
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(10);
  });
});
