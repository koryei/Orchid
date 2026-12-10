import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type BgpPeerStatusListResult,
  type ConnectionSharedKey,
  type FetchLike,
  type GatewayRouteListResult,
  type LocalNetworkGateway,
  type LocalNetworkGatewayListResult,
  type VirtualNetworkGateway,
  type VirtualNetworkGatewayConnection,
  type VirtualNetworkGatewayConnectionListResult,
  type VirtualNetworkGatewayListResult,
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

const RG = { subscriptionId: "sub", resourceGroupName: "rg1" };
const CONN = { ...RG, virtualNetworkGatewayConnectionName: "conn1" };
const LGW = { ...RG, localNetworkGatewayName: "lgw1" };
const GW = { ...RG, virtualNetworkGatewayName: "vpngw1" };

/** Path template prefix as written in the OpenAPI document. */
const TEMPLATE = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network";

/** Path prefix with the literal values used by the mock calls. */
const RESOLVED = "/subscriptions/sub/resourceGroups/rg1/providers/Microsoft.Network";

const GATEWAY: VirtualNetworkGateway = {
  id: "/subscriptions/sub/resourceGroups/rg1/providers/Microsoft.Network/virtualNetworkGateways/vpngw1",
  location: "westus",
  name: "vpngw1",
  properties: { enableBgp: false, gatewayType: "Vpn", vpnType: "RouteBased", activeActive: false },
};

const GATEWAY_LIST: VirtualNetworkGatewayListResult = { value: [GATEWAY], nextLink: "next-page" };

const LOCAL_GATEWAY: LocalNetworkGateway = {
  id: "/subscriptions/sub/resourceGroups/rg1/providers/Microsoft.Network/localNetworkGateways/lgw1",
  location: "westus",
  name: "lgw1",
  properties: { gatewayIpAddress: "12.0.0.1", localNetworkAddressSpace: { addressPrefixes: ["12.0.0.0/8"] } },
};

const LOCAL_GATEWAY_LIST: LocalNetworkGatewayListResult = { value: [LOCAL_GATEWAY] };

const CONNECTION: VirtualNetworkGatewayConnection = {
  id: "/subscriptions/sub/resourceGroups/rg1/providers/Microsoft.Network/connections/conn1",
  location: "westus",
  name: "conn1",
  properties: { connectionType: "IPsec", virtualNetworkGateway1: GATEWAY, routingWeight: 0 },
};

const CONNECTION_LIST: VirtualNetworkGatewayConnectionListResult = { value: [CONNECTION] };

const SHARED_KEY: ConnectionSharedKey = { value: "temp1234" };

const ROUTES: GatewayRouteListResult = {
  value: [{ network: "10.0.0.0/24", nextHop: "10.0.0.1", weight: 0, origin: "Igp" }],
};

const BGP_STATUS: BgpPeerStatusListResult = {
  value: [{ neighbor: "10.1.0.1", state: "Connected", asn: 65515 }],
};

describe("SDK endpoint manifest", () => {
  test("covers every (METHOD, path) of the OpenAPI document", () => {
    const keys = new Set(SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`));
    expect(SDK_ENDPOINTS).toHaveLength(28);
    expect(keys.size).toBe(28);
    expect(keys.has(`GET ${TEMPLATE}/connections`)).toBe(true);
    expect(keys.has(`POST ${TEMPLATE}/connections/{virtualNetworkGatewayConnectionName}/sharedkey/reset`)).toBe(
      true
    );
    expect(keys.has(`GET ${TEMPLATE}/virtualNetworkGateways/{virtualNetworkGatewayName}/connections`)).toBe(true);
    expect(keys.has(`POST ${TEMPLATE}/virtualNetworkGateways/{virtualNetworkGatewayName}/getBgpPeerStatus`)).toBe(
      true
    );
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("virtualNetworkGatewaysList hits the collection path with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json(GATEWAY_LIST));
    const client = new OrchidClient({ fetch });
    const result = await client.virtualNetworkGatewaysList(RG);
    expect(result).toEqual(GATEWAY_LIST);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(`${RESOLVED}/virtualNetworkGateways`);
    expect(url.searchParams.get("api-version")).toBe("2017-11-01");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("encodes path parameters and sends the bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json(LOCAL_GATEWAY));
    const client = createClient({ fetch, accessToken: "token-value" });
    const result = await client.localNetworkGatewaysGet({
      subscriptionId: "sub",
      resourceGroupName: "rg 1",
      localNetworkGatewayName: "lgw/1",
    });
    expect(result).toEqual(LOCAL_GATEWAY);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/sub/resourceGroups/rg%201/providers/Microsoft.Network/localNetworkGateways/lgw%2F1"
    );
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
  });

  test("createOrUpdate sends a JSON body with PUT", async () => {
    const { fetch, calls } = mockFetch(() => json(GATEWAY, 201));
    const client = new OrchidClient({ fetch });
    const result = await client.virtualNetworkGatewaysCreateOrUpdate(GW, GATEWAY);
    expect(result).toEqual(GATEWAY);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "null")).toEqual(GATEWAY);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${RESOLVED}/virtualNetworkGateways/vpngw1`);
  });

  test("updateTags issues PATCH with the tags payload", async () => {
    const { fetch, calls } = mockFetch(() => json({ ...CONNECTION, tags: { tag1: "value1" } }));
    const client = new OrchidClient({ fetch });
    const result = await client.virtualNetworkGatewayConnectionsUpdateTags(CONN, { tags: { tag1: "value1" } });
    expect(result.tags).toEqual({ tag1: "value1" });
    expect(calls[0]?.method).toBe("PATCH");
    expect(JSON.parse(calls[0]?.body ?? "null")).toEqual({ tags: { tag1: "value1" } });
  });

  test("delete tolerates an empty 204 body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    const result = await client.virtualNetworkGatewaysDelete(GW);
    expect(result).toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("getAdvertisedRoutes forwards the required peer query parameter", async () => {
    const { fetch, calls } = mockFetch(() => json(ROUTES));
    const client = new OrchidClient({ fetch });
    const result = await client.virtualNetworkGatewaysGetAdvertisedRoutes({ ...GW, peer: "10.1.0.1" });
    expect(result).toEqual(ROUTES);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("POST");
    expect(url.searchParams.get("peer")).toBe("10.1.0.1");
    expect(url.pathname).toBe(`${RESOLVED}/virtualNetworkGateways/vpngw1/getAdvertisedRoutes`);
  });

  test("getBgpPeerStatus omits an undefined peer and reset forwards gatewayVip", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/getBgpPeerStatus") ? json(BGP_STATUS) : json(GATEWAY)
    );
    const client = new OrchidClient({ fetch });
    await client.virtualNetworkGatewaysGetBgpPeerStatus(GW);
    await client.virtualNetworkGatewaysReset({ ...GW, gatewayVip: "10.2.0.4" });
    expect(new URL(calls[0]?.url ?? "").searchParams.has("peer")).toBe(false);
    expect(new URL(calls[1]?.url ?? "").searchParams.get("gatewayVip")).toBe("10.2.0.4");
  });

  test("listConnections and shared key GET target the nested paths", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/sharedkey") ? json(SHARED_KEY) : json(CONNECTION_LIST)
    );
    const client = new OrchidClient({ fetch });
    await client.virtualNetworkGatewaysListConnections(GW);
    await client.virtualNetworkGatewayConnectionsGetSharedKey(CONN);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${RESOLVED}/virtualNetworkGateways/vpngw1/connections`);
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(`${RESOLVED}/connections/conn1/sharedkey`);
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(SHARED_KEY)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.virtualNetworkGatewayConnectionsGetSharedKey(CONN)).resolves.toEqual(SHARED_KEY);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 503, message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.localNetworkGatewaysList(RG).catch((err: unknown) => err);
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
    await expect(client.virtualNetworkGatewayConnectionsList(RG)).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.localNetworkGatewaysList(RG)).rejects.toThrow("Malformed JSON response");
  });

  test("rejects missing path parameters and unsupported protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/subscriptions")).toThrow("Unsupported protocol");
    const safe = new OrchidClient();
    expect(() => safe.virtualNetworkGatewaysGet({ ...GW, virtualNetworkGatewayName: "" })).toThrow(
      "Missing required path parameter"
    );
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.localNetworkGatewaysList(RG, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(28);
    const keys = new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`));
    expect(keys.size).toBe(28);
    expect(keys.has(`PUT ${TEMPLATE}/connections/{virtualNetworkGatewayConnectionName}`)).toBe(true);
    expect(keys.has(`POST ${TEMPLATE}/connections/{virtualNetworkGatewayConnectionName}/sharedkey/reset`)).toBe(
      true
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("tool keys match the SDK endpoint manifest exactly", () => {
    const sdk = new Set(SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`));
    const mcp = new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`));
    expect([...mcp].sort()).toEqual([...sdk].sort());
  });

  test("virtual_network_gateways_list handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(GATEWAY_LIST));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "virtual_network_gateways_list");
    if (!tool) {
      throw new Error("virtual_network_gateways_list tool missing");
    }
    const result = await tool.handler(RG);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(GATEWAY_LIST));
  });

  test("validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ code: 401, message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("local_network_gateways_get", { subscriptionId: "s" });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("local_network_gateways_get", LGW);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(28);
  });

  test("delete handler serializes the empty result as null", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 202 }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "virtual_network_gateway_connections_delete");
    if (!tool) {
      throw new Error("virtual_network_gateway_connections_delete tool missing");
    }
    const result = await tool.handler(CONN);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("set_shared_key handler sends the body and returns the key", async () => {
    const { fetch, calls } = mockFetch(() => json(SHARED_KEY));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("virtual_network_gateway_connections_set_shared_key", {
      ...CONN,
      body: { value: "temp1234" },
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(SHARED_KEY));
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "null")).toEqual({ value: "temp1234" });
  });

  test("reset_shared_key enforces the 1..128 key length bound", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({ keyLength: 12 })).fetch }));
    const tooLong = await server.callTool("virtual_network_gateway_connections_reset_shared_key", {
      ...CONN,
      body: { keyLength: 200 },
    });
    expect(tooLong.isError).toBe(true);
    expect(tooLong.content[0]?.text).toContain("Invalid input");
    const ok = await server.callTool("virtual_network_gateway_connections_reset_shared_key", {
      ...CONN,
      body: { keyLength: 12 },
    });
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe(JSON.stringify({ keyLength: 12 }));
  });
});
