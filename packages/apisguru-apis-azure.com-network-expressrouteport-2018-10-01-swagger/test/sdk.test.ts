import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  expandPath,
  type ExpressRoutePort,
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

const ports: ExpressRoutePort[] = [
  {
    id: "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.Network/expressRoutePorts/portName",
    location: "westus",
    name: "portName",
    type: "Microsoft.Network/expressRoutePorts",
    properties: { bandwidthInGbps: 100, encapsulation: "QinQ", peeringLocation: "peeringLocationName" },
  },
];

const firstPort: ExpressRoutePort = ports[0] ?? {};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS).toHaveLength(10);
    const keys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`);
    expect(new Set(keys).size).toBe(10);
    expect(keys).toContain(
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/ExpressRoutePorts/{expressRoutePortName}"
    );
    expect(keys).toContain(
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/ExpressRoutePorts/{expressRoutePortName}/links/{linkName}"
    );
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });

  test("expandPath encodes every placeholder and rejects missing values", () => {
    expect(expandPath("/a/{name}/b", { name: "x y/z" })).toBe("/a/x%20y%2Fz/b");
    expect(() => expandPath("/a/{name}", {})).toThrow("Missing required path parameter: name");
  });
});

describe("OrchidClient", () => {
  test("listExpressRoutePorts hits the subscription-scoped path with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: ports }));
    const client = new OrchidClient({ fetch, subscriptionId: "subid" });
    const result = await client.listExpressRoutePorts();
    expect(result.value).toEqual(ports);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/subscriptions/subid/providers/Microsoft.Network/ExpressRoutePorts");
    expect(url.searchParams.get("api-version")).toBe("2018-10-01");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getExpressRoutePortsLocation encodes the location name", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "locationName", location: "westus" }));
    const client = createClient({ fetch, subscriptionId: "subid", accessToken: "token" });
    const location = await client.getExpressRoutePortsLocation("locationName");
    expect(location.name).toBe("locationName");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/subid/providers/Microsoft.Network/ExpressRoutePortsLocations/locationName"
    );
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token");
  });

  test("listExpressRouteLinks and getExpressRouteLink use the nested link paths", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/links") ? json({ value: [{ name: "link1" }] }) : json({ name: "link1" })
    );
    const client = new OrchidClient({ fetch, subscriptionId: "subid" });
    const list = await client.listExpressRouteLinks("rg1", "portName");
    expect(list.value).toEqual([{ name: "link1" }]);
    const link = await client.getExpressRouteLink("rg1", "portName", "link1");
    expect(link.name).toBe("link1");
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(
      "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.Network/ExpressRoutePorts/portName/links/link1"
    );
  });

  test("createOrUpdateExpressRoutePort sends a JSON PUT body", async () => {
    const { fetch, calls } = mockFetch(() => json(firstPort, 201));
    const client = new OrchidClient({ fetch, subscriptionId: "subid" });
    const created = await client.createOrUpdateExpressRoutePort("rg1", "portName", firstPort);
    expect(created.name).toBe("portName");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(firstPort as unknown as Record<string, unknown>);
  });

  test("updateExpressRoutePortTags PATCHes a tags object", async () => {
    const { fetch, calls } = mockFetch(() => json({ ...firstPort, tags: { env: "prod" } }));
    const client = new OrchidClient({ fetch, subscriptionId: "subid" });
    const updated = await client.updateExpressRoutePortTags("rg1", "portName", { tags: { env: "prod" } });
    expect(updated.tags).toEqual({ env: "prod" });
    expect(calls[0]?.method).toBe("PATCH");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ tags: { env: "prod" } });
  });

  test("deleteExpressRoutePort resolves on 204 and tolerates an empty body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch, subscriptionId: "subid" });
    await expect(client.deleteExpressRoutePort("rg1", "portName")).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: ports })
    );
    const client = new OrchidClient({ fetch, subscriptionId: "subid", baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listExpressRoutePorts()).resolves.toEqual({ value: ports });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, subscriptionId: "subid", baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listExpressRoutePorts().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const client = new OrchidClient({ fetch, subscriptionId: "subid", maxRetries: 3 });
    await expect(client.getExpressRoutePort("rg1", "portName")).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, subscriptionId: "subid", maxRetries: 0 });
    await expect(client.listExpressRoutePortsLocations()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, subscriptionId: "subid", maxRetries: 0 });
    await expect(client.listExpressRoutePorts({ signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and CRLF header injection", async () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test", subscriptionId: "subid" });
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}", { subscriptionId: "subid" })).toThrow(
      "Unsupported protocol"
    );
    const { fetch } = mockFetch(() => json({}));
    const injected = new OrchidClient({
      fetch,
      subscriptionId: "subid",
      headers: { "X-Test": "a\r\nInjected: 1" },
    });
    await expect(injected.listExpressRoutePorts()).rejects.toThrow("Invalid CRLF sequence in header value");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual(SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`));
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("express_route_ports_get handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(firstPort));
    const tools = createMcpTools(new OrchidClient({ fetch, subscriptionId: "subid" }));
    const tool = tools.find((entry) => entry.name === "express_route_ports_get");
    if (!tool) {
      throw new Error("express_route_ports_get tool missing");
    }
    const result = await tool.handler({ resourceGroupName: "rg1", expressRoutePortName: "portName" });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual(firstPort as unknown as Record<string, unknown>);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.Network/ExpressRoutePorts/portName"
    );
  });

  test("handlers validate input and report HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "not found" }, 404));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: "subid" }));
    const invalid = await server.callTool("express_route_ports_get", { resourceGroupName: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("express_route_ports_get", {
      resourceGroupName: "rg1",
      expressRoutePortName: "portName",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("unknown tools return an error result and listTools is complete", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(10);
  });
});
