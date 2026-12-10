import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type ExpressRouteConnection,
  type ExpressRouteConnectionList,
  type ExpressRouteGateway,
  type ExpressRouteGatewayList,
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

const GATEWAY: ExpressRouteGateway = {
  etag: "w/\\00000000-0000-0000-0000-000000000000\\",
  id: "/subscriptions/subid/resourceGroups/rg/providers/Microsoft.Network/expressRouteGateways/gw",
  location: "westus",
  name: "gw",
  properties: {
    provisioningState: "Succeeded",
    virtualHub: { id: "/subscriptions/subid/resourceGroups/rg/providers/Microsoft.Network/virtualHubs/hub" },
  },
  type: "Microsoft.Network/expressRouteGateways",
};

const GATEWAY_LIST: ExpressRouteGatewayList = { value: [GATEWAY] };

const CONNECTION: ExpressRouteConnection = {
  id: "/subscriptions/subid/resourceGroups/rg/providers/Microsoft.Network/expressRouteGateways/gw/expressRouteConnections/c1",
  name: "c1",
  properties: {
    authorizationKey: "authorizationKey",
    expressRouteCircuitPeering: {
      id: "/subscriptions/subid/resourceGroups/rg/providers/Microsoft.Network/expressRouteCircuits/circuitName/peerings/AzurePrivatePeering",
    },
    routingWeight: 1,
  },
};

const CONNECTION_LIST: ExpressRouteConnectionList = { value: [CONNECTION] };

const SUB = "sub";
const RG = "rg";
const GW = "gw";
const CONN = "c1";
const GATEWAY_BASE = `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.Network/expressRouteGateways`;
const GATEWAY_PATH = `${GATEWAY_BASE}/${GW}`;
const CONNECTION_PATH = `${GATEWAY_PATH}/expressRouteConnections/${CONN}`;

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI path and method exactly once", () => {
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
  test("lists gateways by subscription with api-version and accept header", async () => {
    const { fetch, calls } = mockFetch(() => json(GATEWAY_LIST));
    const client = new OrchidClient({ fetch });
    const result = await client.expressRouteGatewaysListBySubscription({ subscriptionId: SUB });
    expect(result).toEqual(GATEWAY_LIST);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(`/subscriptions/${SUB}/providers/Microsoft.Network/expressRouteGateways`);
    expect(url.searchParams.get("api-version")).toBe("2019-02-01");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("lists gateways by resource group and encodes path segments", async () => {
    const { fetch, calls } = mockFetch(() => json(GATEWAY_LIST));
    const client = createClient({ fetch });
    const result = await client.expressRouteGatewaysListByResourceGroup({
      subscriptionId: "sub id",
      resourceGroupName: "rg/one",
    });
    expect(result).toEqual(GATEWAY_LIST);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/sub%20id/resourceGroups/rg%2Fone/providers/Microsoft.Network/expressRouteGateways`
    );
  });

  test("gets a gateway and sends the bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json(GATEWAY));
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    const result = await client.expressRouteGatewaysGet({
      subscriptionId: SUB,
      resourceGroupName: RG,
      expressRouteGatewayName: GW,
    });
    expect(result).toEqual(GATEWAY);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(GATEWAY_PATH);
  });

  test("creates or updates a gateway with a JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json(GATEWAY, 201));
    const client = new OrchidClient({ fetch });
    const result = await client.expressRouteGatewaysCreateOrUpdate(
      { subscriptionId: SUB, resourceGroupName: RG, expressRouteGatewayName: GW },
      GATEWAY
    );
    expect(result).toEqual(GATEWAY);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(GATEWAY);
  });

  test("deletes a gateway tolerating an empty 204 body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    const result = await client.expressRouteGatewaysDelete({
      subscriptionId: SUB,
      resourceGroupName: RG,
      expressRouteGatewayName: GW,
    });
    expect(result).toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(GATEWAY_PATH);
  });

  test("lists connections and gets a connection", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json(CONNECTION_LIST) : json(CONNECTION)
    );
    const client = new OrchidClient({ fetch });
    const list = await client.expressRouteConnectionsList({
      subscriptionId: SUB,
      resourceGroupName: RG,
      expressRouteGatewayName: GW,
    });
    expect(list).toEqual(CONNECTION_LIST);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${GATEWAY_PATH}/expressRouteConnections`);
    const one = await client.expressRouteConnectionsGet({
      subscriptionId: SUB,
      resourceGroupName: RG,
      expressRouteGatewayName: GW,
      connectionName: CONN,
    });
    expect(one).toEqual(CONNECTION);
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(CONNECTION_PATH);
  });

  test("creates or updates and deletes a connection", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "DELETE" ? new Response(null, { status: 200 }) : json(CONNECTION, 201)
    );
    const client = new OrchidClient({ fetch });
    const params = {
      subscriptionId: SUB,
      resourceGroupName: RG,
      expressRouteGatewayName: GW,
      connectionName: CONN,
    };
    const created = await client.expressRouteConnectionsCreateOrUpdate(params, CONNECTION);
    expect(created).toEqual(CONNECTION);
    expect(calls[0]?.method).toBe("PUT");
    const deleted = await client.expressRouteConnectionsDelete(params);
    expect(deleted).toBeUndefined();
    expect(calls[1]?.method).toBe("DELETE");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(GATEWAY)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(
      client.expressRouteGatewaysGet({ subscriptionId: SUB, resourceGroupName: RG, expressRouteGatewayName: GW })
    ).resolves.toEqual(GATEWAY);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 503, message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .expressRouteGatewaysListBySubscription({ subscriptionId: SUB })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: 503, message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 4xx errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 400, message: "bad request" }, 400));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(
      client.expressRouteGatewaysListBySubscription({ subscriptionId: SUB })
    ).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(
      client.expressRouteGatewaysListBySubscription({ subscriptionId: SUB })
    ).rejects.toThrow("Malformed JSON response");
  });

  test("rejects missing path parameters and unsupported protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl(GATEWAY_PATH)).toThrow("Unsupported protocol");
    expect(() =>
      client.expressRouteGatewaysGet({ subscriptionId: "", resourceGroupName: RG, expressRouteGatewayName: GW })
    ).toThrow("Missing required path parameter");
  });

  test("rejects CRLF sequences in header values", async () => {
    const { fetch } = mockFetch(() => json(GATEWAY_LIST));
    const client = new OrchidClient({ fetch, headers: { "X-Bad": "a\r\nb" } });
    await expect(
      client.expressRouteGatewaysListBySubscription({ subscriptionId: SUB })
    ).rejects.toThrow("Invalid CRLF sequence in header value");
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
      client.expressRouteGatewaysListBySubscription({ subscriptionId: SUB }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    const keys = new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`));
    for (const endpoint of SDK_ENDPOINTS) {
      expect(keys.has(`${endpoint.method} ${endpoint.path}`)).toBe(true);
    }
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list_by_subscription handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(GATEWAY_LIST));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "express_route_gateways_list_by_subscription");
    if (!tool) {
      throw new Error("tool missing");
    }
    const result = await tool.handler({ subscriptionId: SUB });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(GATEWAY_LIST));
  });

  test("gateway tools round-trip through the mock server", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "DELETE" ? new Response(null, { status: 204 }) : json(GATEWAY)
    );
    const server = createMcpServer(new OrchidClient({ fetch }));
    const base = { subscriptionId: SUB, resourceGroupName: RG, expressRouteGatewayName: GW };
    const got = await server.callTool("express_route_gateways_get", base);
    expect(got.isError).toBeUndefined();
    expect(got.content[0]?.text).toBe(JSON.stringify(GATEWAY));
    const put = await server.callTool("express_route_gateways_create_or_update", {
      ...base,
      body: { properties: { virtualHub: { id: "hub" } } },
    });
    expect(put.isError).toBeUndefined();
    const del = await server.callTool("express_route_gateways_delete", base);
    expect(del.isError).toBeUndefined();
    expect(del.content[0]?.text).toBe("null");
    expect(calls.map((call) => call.method)).toEqual(["GET", "PUT", "DELETE"]);
  });

  test("connection tools validate input and report HTTP failures", async () => {
    const { fetch } = mockFetch((url, init) =>
      init?.method === "GET" && url.pathname.endsWith(`/${CONN}`)
        ? json({ code: 401, message: "unauthorized" }, 401)
        : json(CONNECTION_LIST)
    );
    const server = createMcpServer(new OrchidClient({ fetch }));
    const base = {
      subscriptionId: SUB,
      resourceGroupName: RG,
      expressRouteGatewayName: GW,
      connectionName: CONN,
    };
    const invalid = await server.callTool("express_route_connections_get", { subscriptionId: SUB });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("express_route_connections_get", base);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
    const listed = await server.callTool("express_route_connections_list", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      expressRouteGatewayName: GW,
    });
    expect(listed.isError).toBeUndefined();
    expect(listed.content[0]?.text).toBe(JSON.stringify(CONNECTION_LIST));
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
