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

const SUBSCRIPTION = "subid";
const RESOURCE_GROUP = "rg1";
const PORT_NAME = "portName";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`);
    expect(keys).toEqual([
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/ExpressRoutePorts",
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/ExpressRoutePortsLocations",
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/ExpressRoutePortsLocations/{locationName}",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/ExpressRoutePorts",
      "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/ExpressRoutePorts/{expressRoutePortName}",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/ExpressRoutePorts/{expressRoutePortName}",
      "PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/ExpressRoutePorts/{expressRoutePortName}",
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/ExpressRoutePorts/{expressRoutePortName}",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/ExpressRoutePorts/{expressRoutePortName}/links",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/ExpressRoutePorts/{expressRoutePortName}/links/{linkName}",
    ]);
    expect(new Set(keys).size).toBe(keys.length);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listExpressRoutePorts expands subscriptionId and sends api-version", async () => {
    const payload = { value: [{ name: PORT_NAME, location: "westus" }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch, subscriptionId: SUBSCRIPTION, accessToken: "token-123" });
    const result = await client.listExpressRoutePorts();
    expect(result).toEqual(payload as never);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(`/subscriptions/${SUBSCRIPTION}/providers/Microsoft.Network/ExpressRoutePorts`);
    expect(url.searchParams.get("api-version")).toBe("2019-04-01");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("listExpressRoutePortsLocations and getExpressRoutePortsLocation hit their paths", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/ExpressRoutePortsLocations")
        ? json({ value: [{ name: "locationName" }] })
        : json({ name: "locationName", properties: { availableBandwidths: [] } })
    );
    const client = createClient({ fetch, subscriptionId: SUBSCRIPTION });
    await client.listExpressRoutePortsLocations();
    await client.getExpressRoutePortsLocation("locationName");
    expect(calls).toHaveLength(2);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/providers/Microsoft.Network/ExpressRoutePortsLocations`
    );
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/providers/Microsoft.Network/ExpressRoutePortsLocations/locationName`
    );
  });

  test("listExpressRoutePortsByResourceGroup encodes the resource group path", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch, subscriptionId: SUBSCRIPTION });
    await client.listExpressRoutePortsByResourceGroup("rg one");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/resourceGroups/rg%20one/providers/Microsoft.Network/ExpressRoutePorts`
    );
  });

  test("getExpressRoutePort returns the port document", async () => {
    const port = { name: PORT_NAME, properties: { bandwidthInGbps: 100 } };
    const { fetch, calls } = mockFetch(() => json(port));
    const client = new OrchidClient({ fetch, subscriptionId: SUBSCRIPTION });
    const result = await client.getExpressRoutePort(RESOURCE_GROUP, PORT_NAME);
    expect(result.name).toBe(PORT_NAME);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Network/ExpressRoutePorts/${PORT_NAME}`
    );
  });

  test("deleteExpressRoutePort tolerates an empty 204 response", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch, subscriptionId: SUBSCRIPTION });
    await expect(client.deleteExpressRoutePort(RESOURCE_GROUP, PORT_NAME)).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("updateExpressRoutePortTags sends a JSON PATCH body", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: PORT_NAME, tags: { env: "test" } }));
    const client = new OrchidClient({ fetch, subscriptionId: SUBSCRIPTION });
    const result = await client.updateExpressRoutePortTags(RESOURCE_GROUP, PORT_NAME, {
      tags: { env: "test" },
    });
    expect(result.tags).toEqual({ env: "test" });
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ tags: { env: "test" } });
  });

  test("createOrUpdateExpressRoutePort sends a JSON PUT body", async () => {
    const body = { location: "westus", properties: { bandwidthInGbps: 100 } };
    const { fetch, calls } = mockFetch(() => json(body, 201));
    const client = new OrchidClient({ fetch, subscriptionId: SUBSCRIPTION });
    const result = await client.createOrUpdateExpressRoutePort(RESOURCE_GROUP, PORT_NAME, body);
    expect(result.location).toBe("westus");
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);
  });

  test("listExpressRouteLinks and getExpressRouteLink address link paths", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/links") ? json({ value: [] }) : json({ name: "linkName" })
    );
    const client = new OrchidClient({ fetch, subscriptionId: SUBSCRIPTION });
    await client.listExpressRouteLinks(RESOURCE_GROUP, PORT_NAME);
    const link = await client.getExpressRouteLink(RESOURCE_GROUP, PORT_NAME, "linkName");
    expect(link.name).toBe("linkName");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Network/ExpressRoutePorts/${PORT_NAME}/links`
    );
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Network/ExpressRoutePorts/${PORT_NAME}/links/linkName`
    );
  });

  test("per-call subscriptionId and apiVersion override the client defaults", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch, subscriptionId: SUBSCRIPTION });
    await client.listExpressRoutePorts({ subscriptionId: "other", apiVersion: "2021-01-01" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/subscriptions/other/providers/Microsoft.Network/ExpressRoutePorts");
    expect(url.searchParams.get("api-version")).toBe("2021-01-01");
  });

  test("missing subscriptionId is rejected before any request", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch });
    await expect(client.listExpressRoutePorts()).rejects.toThrow("Missing subscriptionId");
    expect(calls).toHaveLength(0);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, subscriptionId: SUBSCRIPTION, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listExpressRoutePorts()).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, subscriptionId: SUBSCRIPTION, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listExpressRoutePorts().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "bad token" }, 401));
    const client = new OrchidClient({ fetch, subscriptionId: SUBSCRIPTION, maxRetries: 3 });
    await expect(client.getExpressRoutePort(RESOURCE_GROUP, PORT_NAME)).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, subscriptionId: SUBSCRIPTION, maxRetries: 0 });
    await expect(client.listExpressRoutePorts()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, subscriptionId: SUBSCRIPTION, maxRetries: 0 });
    await expect(client.listExpressRoutePorts({ signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and CRLF header injection", async () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/subscriptions")).toThrow("Unsupported protocol");
    const { fetch } = mockFetch(() => json({ value: [] }));
    const injected = new OrchidClient({
      fetch,
      subscriptionId: SUBSCRIPTION,
      headers: { "X-Test": "value\r\nX-Evil: 1" },
    });
    await expect(injected.listExpressRoutePorts()).rejects.toThrow("Invalid CRLF");
  });

  test("expandPath rejects missing and empty path parameters", () => {
    const client = new OrchidClient();
    expect(() => client.expandPath("/subscriptions/{subscriptionId}", {})).toThrow(
      "Missing path parameter: subscriptionId"
    );
    expect(() => client.expandPath("/subscriptions/{subscriptionId}", { subscriptionId: "" })).toThrow(
      "Path parameter must not be empty"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("express_route_ports_get handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: PORT_NAME }));
    const tools = createMcpTools(new OrchidClient({ fetch, subscriptionId: SUBSCRIPTION }));
    const tool = tools.find((entry) => entry.name === "express_route_ports_get");
    if (!tool) {
      throw new Error("express_route_ports_get tool missing");
    }
    const result = await tool.handler({ resourceGroupName: RESOURCE_GROUP, expressRoutePortName: PORT_NAME });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(`{"name":"${PORT_NAME}"}`);
    expect(calls).toHaveLength(1);
  });

  test("express_route_ports_delete handler returns a null payload for 204", async () => {
    const { fetch } = mockFetch(() => new Response(null, { status: 204 }));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUBSCRIPTION }));
    const result = await server.callTool("express_route_ports_delete", {
      resourceGroupName: RESOURCE_GROUP,
      expressRoutePortName: PORT_NAME,
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
  });

  test("express_route_ports_create_or_update forwards a validated body", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: PORT_NAME }, 201));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUBSCRIPTION }));
    const result = await server.callTool("express_route_ports_create_or_update", {
      resourceGroupName: RESOURCE_GROUP,
      expressRoutePortName: PORT_NAME,
      location: "westus",
      tags: { env: "test" },
      properties: { bandwidthInGbps: 100, encapsulation: "QinQ" },
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      location: "westus",
      tags: { env: "test" },
      properties: {
        bandwidthInGbps: 100,
        encapsulation: "QinQ",
        peeringLocation: undefined,
        resourceGuid: undefined,
        links: undefined,
      },
    });
  });

  test("handlers validate input and report HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad token" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUBSCRIPTION }));
    const invalid = await server.callTool("express_route_ports_get", { resourceGroupName: RESOURCE_GROUP });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("express_route_ports_get", {
      resourceGroupName: RESOURCE_GROUP,
      expressRoutePortName: PORT_NAME,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(10);
  });
});
