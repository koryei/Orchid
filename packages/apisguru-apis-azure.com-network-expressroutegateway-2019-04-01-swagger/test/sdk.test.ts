import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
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
  body: string | null;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    const body = typeof init?.body === "string" ? init.body : null;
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

const GATEWAY: ExpressRouteGateway = {
  etag: "w/00000000-0000-0000-0000-000000000000",
  id: "/subscriptions/subid/resourceGroups/rg/providers/Microsoft.Network/expressRouteGateways/gw",
  location: "westus",
  name: "gw",
  properties: {
    provisioningState: "Succeeded",
    virtualHub: { id: "/subscriptions/subid/resourceGroups/rg/providers/Microsoft.Network/virtualHubs/hub" },
  },
  type: "Microsoft.Network/expressRouteGateways",
};

const CONNECTION: ExpressRouteConnection = {
  id: "/subscriptions/subid/resourceGroups/rg/providers/Microsoft.Network/expressRouteGateways/gw/expressRouteConnections/conn",
  name: "conn",
  properties: {
    authorizationKey: "authorizationKey",
    expressRouteCircuitPeering: {
      id: "/subscriptions/subid/resourceGroups/rg/providers/Microsoft.Network/expressRouteCircuits/c/peerings/AzurePrivatePeering",
    },
    provisioningState: "Succeeded",
    routingWeight: 1,
  },
};

const GATEWAY_PARAMS = {
  subscriptionId: "subid",
  resourceGroupName: "rg",
  expressRouteGatewayName: "gw",
};

const CONNECTION_PARAMS = { ...GATEWAY_PARAMS, connectionName: "conn" };

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toEqual([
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
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("expressRouteGatewaysListBySubscription hits the subscription path with api-version", async () => {
    const payload = { value: [GATEWAY] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.expressRouteGatewaysListBySubscription({ subscriptionId: "sub id" });
    expect(result).toEqual(payload);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/subscriptions/sub%20id/providers/Microsoft.Network/expressRouteGateways");
    expect(url.searchParams.get("api-version")).toBe("2019-04-01");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("expressRouteGatewaysListByResourceGroup interpolates resource group", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch });
    await client.expressRouteGatewaysListByResourceGroup({
      subscriptionId: "subid",
      resourceGroupName: "rg name",
      apiVersion: "2019-04-01",
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/subid/resourceGroups/rg%20name/providers/Microsoft.Network/expressRouteGateways"
    );
    expect(url.searchParams.get("api-version")).toBe("2019-04-01");
  });

  test("expressRouteGatewaysGet sends the bearer token and returns the gateway", async () => {
    const { fetch, calls } = mockFetch(() => json(GATEWAY));
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    const result = await client.expressRouteGatewaysGet(GATEWAY_PARAMS);
    expect(result).toEqual(GATEWAY);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/subid/resourceGroups/rg/providers/Microsoft.Network/expressRouteGateways/gw"
    );
  });

  test("expressRouteGatewaysCreateOrUpdate issues PUT with a JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json(GATEWAY, 201));
    const client = new OrchidClient({ fetch });
    const body: ExpressRouteGateway = { location: "westus", properties: { virtualHub: { id: "hub" } } };
    const result = await client.expressRouteGatewaysCreateOrUpdate({ ...GATEWAY_PARAMS, body });
    expect(result).toEqual(GATEWAY);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);
  });

  test("expressRouteGatewaysDelete tolerates an empty 204 body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await expect(client.expressRouteGatewaysDelete(GATEWAY_PARAMS)).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("expressRouteConnectionsList and Get hit the connection paths", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/expressRouteConnections") ? json({ value: [CONNECTION] }) : json(CONNECTION)
    );
    const client = new OrchidClient({ fetch });
    const list = await client.expressRouteConnectionsList(GATEWAY_PARAMS);
    expect(list.value).toEqual([CONNECTION]);
    const single = await client.expressRouteConnectionsGet(CONNECTION_PARAMS);
    expect(single).toEqual(CONNECTION);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/subid/resourceGroups/rg/providers/Microsoft.Network/expressRouteGateways/gw/expressRouteConnections"
    );
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(
      "/subscriptions/subid/resourceGroups/rg/providers/Microsoft.Network/expressRouteGateways/gw/expressRouteConnections/conn"
    );
  });

  test("expressRouteConnectionsCreateOrUpdate issues PUT and Delete issues DELETE", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json(CONNECTION, 200) : new Response(null, { status: 200 })
    );
    const client = new OrchidClient({ fetch });
    const updated = await client.expressRouteConnectionsCreateOrUpdate({
      ...CONNECTION_PARAMS,
      body: CONNECTION,
    });
    expect(updated).toEqual(CONNECTION);
    await client.expressRouteConnectionsDelete(CONNECTION_PARAMS);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[1]?.method).toBe("DELETE");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(GATEWAY)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.expressRouteGatewaysGet(GATEWAY_PARAMS)).resolves.toEqual(GATEWAY);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 503, message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.expressRouteGatewaysGet(GATEWAY_PARAMS).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: 503, message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 4xx errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 404, message: "missing" }, 404));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.expressRouteGatewaysGet(GATEWAY_PARAMS)).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.expressRouteGatewaysGet(GATEWAY_PARAMS)).rejects.toThrow("Malformed JSON response");
  });

  test("rejects missing path parameters, CRLF headers and unsupported protocols", async () => {
    const insecure = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => insecure.buildUrl("/anything")).toThrow("Unsupported protocol");
    const client = new OrchidClient();
    expect(() =>
      client.expressRouteGatewaysGet({
        subscriptionId: "",
        resourceGroupName: "rg",
        expressRouteGatewayName: "gw",
      })
    ).toThrow("Missing required path parameter");
    expect(() => client.buildUrl("//evil.test/path")).toThrow("URL origin mismatch");
    const crlf = new OrchidClient({ headers: { "X-Test": "a\r\nb" }, fetch: mockFetch(() => json({})).fetch });
    await expect(crlf.expressRouteGatewaysGet(GATEWAY_PARAMS)).rejects.toThrow("Invalid CRLF sequence");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.expressRouteGatewaysGet(GATEWAY_PARAMS, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(9);
    expect(keys).toContain("GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/expressRouteGateways");
    expect(keys).toContain(
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteGateways/{expressRouteGatewayName}/expressRouteConnections/{connectionName}"
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("express_route_gateways_list_by_subscription handler executes the SDK call", async () => {
    const payload = { value: [GATEWAY] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "express_route_gateways_list_by_subscription");
    if (!tool) {
      throw new Error("list tool missing");
    }
    const result = await tool.handler({ subscriptionId: "subid" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(payload));
    expect(calls[0]?.method).toBe("GET");
  });

  test("express_route_connections_get validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ code: 401, message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("express_route_connections_get", { subscriptionId: "s" });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("express_route_connections_get", CONNECTION_PARAMS);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("gateway PUT tool forwards the body and unknown tools error out", async () => {
    const { fetch, calls } = mockFetch(() => json(GATEWAY));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const ok = await server.callTool("express_route_gateways_create_or_update", {
      ...GATEWAY_PARAMS,
      body: { location: "westus", properties: { virtualHub: { id: "hub" } } },
    });
    expect(ok.isError).toBeUndefined();
    expect(JSON.parse(calls[0]?.body ?? "{}").properties.virtualHub.id).toBe("hub");
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(9);
  });

  test("express_route_connections_delete handler deletes and serializes the empty result", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "express_route_connections_delete");
    if (!tool) {
      throw new Error("delete tool missing");
    }
    const result = await tool.handler(CONNECTION_PARAMS);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
    expect(calls[0]?.method).toBe("DELETE");
  });
});
