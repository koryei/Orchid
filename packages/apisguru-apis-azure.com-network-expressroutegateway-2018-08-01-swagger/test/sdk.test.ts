import { describe, expect, test } from "bun:test";
import {
  ApiError,
  ExpressRouteGatewayClient,
  SDK_ENDPOINTS,
  createClient,
  type ExpressRouteConnection,
  type ExpressRouteGateway,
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
    const body = typeof init?.body === "string" ? init.body : undefined;
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers, body });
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

const SUBSCRIPTION = "11111111-2222-3333-4444-555555555555";
const RESOURCE_GROUP = "rg1";
const GATEWAY = "gateway-2";
const CONNECTION = "connectionName";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/expressRouteGateways",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteGateways",
      "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteGateways/{expressRouteGatewayName}",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteGateways/{expressRouteGatewayName}",
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteGateways/{expressRouteGatewayName}",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteGateways/{expressRouteGatewayName}/expressRouteConnections",
      "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteGateways/{expressRouteGatewayName}/expressRouteConnections/{connectionName}",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteGateways/{expressRouteGatewayName}/expressRouteConnections/{connectionName}",
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteGateways/{expressRouteGatewayName}/expressRouteConnections/{connectionName}",
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("ExpressRouteGatewayClient", () => {
  test("listBySubscription targets the management host with api-version and auth headers", async () => {
    const payload = { value: [{ id: "gw", location: "westus", name: GATEWAY }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new ExpressRouteGatewayClient({ fetch, token: "secret-token" });
    const result = await client.listBySubscription(SUBSCRIPTION);
    expect(result).toEqual(payload);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(`/subscriptions/${SUBSCRIPTION}/providers/Microsoft.Network/expressRouteGateways`);
    expect(url.searchParams.get("api-version")).toBe("2018-08-01");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer secret-token");
  });

  test("listByResourceGroup interpolates both path parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch });
    await client.listByResourceGroup(SUBSCRIPTION, RESOURCE_GROUP);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Network/expressRouteGateways`
    );
  });

  test("getGateway and createOrUpdateGateway use GET and PUT with a JSON body", async () => {
    const gateway: ExpressRouteGateway = {
      id: GATEWAY,
      location: "westus",
      properties: { virtualHub: { id: "/subscriptions/sub/virtualHubs/hub" } },
    };
    const { fetch, calls } = mockFetch(() => json(gateway));
    const client = new ExpressRouteGatewayClient({ fetch });
    const fetched = await client.getGateway(SUBSCRIPTION, RESOURCE_GROUP, GATEWAY);
    expect(fetched).toEqual(gateway);
    expect(calls[0]?.method).toBe("GET");

    const created = await client.createOrUpdateGateway(SUBSCRIPTION, RESOURCE_GROUP, GATEWAY, gateway);
    expect(created).toEqual(gateway);
    expect(calls[1]?.method).toBe("PUT");
    expect(calls[1]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual(gateway);
  });

  test("deleteGateway resolves on 202 and deleteConnection resolves on 204", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? new Response(null, { status: 202 }) : new Response(null, { status: 204 })
    );
    const client = createClient({ fetch });
    await expect(client.deleteGateway(SUBSCRIPTION, RESOURCE_GROUP, GATEWAY)).resolves.toBeUndefined();
    await expect(
      client.deleteConnection(SUBSCRIPTION, RESOURCE_GROUP, GATEWAY, CONNECTION)
    ).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[1]?.method).toBe("DELETE");
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Network/expressRouteGateways/${GATEWAY}/expressRouteConnections/${CONNECTION}`
    );
  });

  test("listConnections, getConnection and createOrUpdateConnection round-trip", async () => {
    const connection: ExpressRouteConnection = {
      id: CONNECTION,
      name: CONNECTION,
      properties: {
        authorizationKey: "authorizationKey",
        expressRouteCircuitPeering: { id: "/subscriptions/sub/expressRouteCircuits/c/peerings/AzurePrivatePeering" },
        routingWeight: 2,
      },
    };
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ value: [connection] }) : json(connection)
    );
    const client = createClient({ fetch });
    const listed = await client.listConnections(SUBSCRIPTION, RESOURCE_GROUP, GATEWAY);
    expect(listed.value).toHaveLength(1);
    const got = await client.getConnection(SUBSCRIPTION, RESOURCE_GROUP, GATEWAY, CONNECTION);
    expect(got).toEqual(connection);
    await client.createOrUpdateConnection(SUBSCRIPTION, RESOURCE_GROUP, GATEWAY, CONNECTION, connection);
    expect(calls.map((call) => call.method)).toEqual(["GET", "GET", "PUT"]);
    expect(JSON.parse(calls[2]?.body ?? "{}")).toEqual(connection);
  });

  test("retries 429 honouring Retry-After, then surfaces ApiError when 503 persists", async () => {
    const flaky = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new ExpressRouteGatewayClient({ fetch: flaky.fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listBySubscription(SUBSCRIPTION)).resolves.toEqual({ value: [] });
    expect(flaky.calls).toHaveLength(2);

    const down = mockFetch(() => json({ message: "down" }, 503));
    const failing = new ExpressRouteGatewayClient({ fetch: down.fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await failing.listBySubscription(SUBSCRIPTION).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(down.calls).toHaveLength(2);
  });

  test("rejects path traversal, malformed JSON, cross-origin base URLs and CRLF headers", async () => {
    const traversal = new ExpressRouteGatewayClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(traversal.getGateway(SUBSCRIPTION, RESOURCE_GROUP, "..")).rejects.toThrow(
      "Path traversal segment rejected"
    );
    await expect(traversal.getGateway(SUBSCRIPTION, RESOURCE_GROUP, "")).rejects.toThrow(
      "Missing path parameter: expressRouteGatewayName"
    );

    const malformed = new ExpressRouteGatewayClient({
      fetch: mockFetch(() => new Response("{not-json")).fetch,
      maxRetries: 0,
    });
    await expect(malformed.listBySubscription(SUBSCRIPTION)).rejects.toThrow("Malformed JSON response");

    expect(() => new ExpressRouteGatewayClient({ baseUrl: "ftp://example.test" }).buildUrl("/providers")).toThrow(
      "Unsupported protocol"
    );

    const crlf = new ExpressRouteGatewayClient({
      fetch: mockFetch(() => json({})).fetch,
      headers: { "X-Injected": "value\r\nX-Evil: 1" },
    });
    await expect(crlf.listBySubscription(SUBSCRIPTION)).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
  });
});

describe("MCP server", () => {
  test("exposes one strict Zod tool per OpenAPI operation", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list-by-subscription handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ value: [{ name: GATEWAY }] }));
    const tools = createMcpTools(new ExpressRouteGatewayClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "express_route_gateways_list_by_subscription");
    if (!tool) {
      throw new Error("list tool missing");
    }
    const result = await tool.handler({ subscriptionId: SUBSCRIPTION });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"value\":[{\"name\":\"gateway-2\"}]}");
  });

  test("gateway get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "forbidden" }, 403));
    const server = createMcpServer(new ExpressRouteGatewayClient({ fetch }));
    const invalid = await server.callTool("express_route_gateways_get", {
      subscriptionId: "",
      resourceGroupName: RESOURCE_GROUP,
      expressRouteGatewayName: GATEWAY,
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("express_route_gateways_get", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      expressRouteGatewayName: GATEWAY,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("create connection tool forwards the parsed body and unknown tools fail", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: CONNECTION }));
    const server = createMcpServer(new ExpressRouteGatewayClient({ fetch }));
    const result = await server.callTool("express_route_connections_create_or_update", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      expressRouteGatewayName: GATEWAY,
      connectionName: CONNECTION,
      body: {
        name: CONNECTION,
        properties: { expressRouteCircuitPeering: { id: "/peering" }, routingWeight: 1 },
      },
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      name: CONNECTION,
      properties: { expressRouteCircuitPeering: { id: "/peering" }, routingWeight: 1 },
    });

    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(9);
  });
});
