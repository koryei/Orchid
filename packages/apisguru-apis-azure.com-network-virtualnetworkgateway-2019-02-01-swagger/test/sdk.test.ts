import { describe, expect, test } from "bun:test";
import {
  ApiError,
  NetworkManagementClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type VirtualNetworkGateway,
  type VirtualNetworkGatewayConnectionListResult,
  type VirtualNetworkGatewayListResult,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";
import { CONNECTION, CONNECTIONS, fillPath } from "../src/paths";
import { buildRequestUrl, normalizeBaseUrl } from "../src/url";

interface Recorded {
  url: URL;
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
      url,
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

const CONNECTION_LIST: VirtualNetworkGatewayConnectionListResult = {
  value: [
    {
      etag: 'W/"00000000-0000-0000-0000-000000000000"',
      id: `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.Network/connections/conn1`,
      location: "centralus",
      name: "conn1",
      properties: { connectionType: "IPsec", connectionProtocol: "IKEv1" },
      type: "Microsoft.Network/connections",
    },
  ],
};

const GATEWAY_LIST: VirtualNetworkGatewayListResult = {
  value: [
    {
      id: `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.Network/virtualNetworkGateways/vpngw`,
      location: "centralus",
      name: "vpngw",
      properties: { gatewayType: "Vpn", vpnType: "RouteBased" },
      type: "Microsoft.Network/virtualNetworkGateways",
    },
  ],
};

const GATEWAY: VirtualNetworkGateway = {
  id: `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.Network/virtualNetworkGateways/vpngw`,
  location: "centralus",
  name: "vpngw",
  properties: { gatewayType: "Vpn", vpnType: "RouteBased", enableBgp: false },
  type: "Microsoft.Network/virtualNetworkGateways",
};

function firstCall(calls: Recorded[]): Recorded {
  const call = calls[0];
  if (!call) throw new Error("no request recorded");
  return call;
}

describe("SDK endpoint manifest", () => {
  test("covers all 31 OpenAPI operations exactly once", () => {
    expect(SDK_ENDPOINTS).toHaveLength(31);
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(new Set(keys).size).toBe(31);
    expect(keys).toContain(`GET ${CONNECTIONS}`);
    expect(keys).toContain(
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworkGateways/{virtualNetworkGatewayName}/setvpnclientipsecparameters"
    );
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("path and URL helpers", () => {
  test("fillPath substitutes and encodes placeholders", () => {
    expect(fillPath(CONNECTION, { subscriptionId: SUB, resourceGroupName: "a b", virtualNetworkGatewayConnectionName: "c/1" })).toBe(
      `/subscriptions/${SUB}/resourceGroups/a%20b/providers/Microsoft.Network/connections/c%2F1`
    );
  });

  test("fillPath rejects missing parameters and protocol-relative templates", () => {
    expect(() => fillPath(CONNECTION, {})).toThrow("Missing required path parameter");
    expect(() => fillPath("//evil.example.com/{subscriptionId}", { subscriptionId: SUB })).toThrow(
      "origin mismatch"
    );
  });

  test("normalizeBaseUrl strips exactly one trailing slash", () => {
    expect(normalizeBaseUrl("https://management.azure.com/")).toBe("https://management.azure.com");
    expect(normalizeBaseUrl("https://management.azure.com")).toBe("https://management.azure.com");
  });

  test("buildRequestUrl drops empty query values", () => {
    const url = buildRequestUrl(
      "https://management.azure.com",
      CONNECTIONS,
      { subscriptionId: SUB, resourceGroupName: RG },
      { "api-version": "2019-02-01", peer: undefined, empty: "" }
    );
    expect(url.searchParams.get("api-version")).toBe("2019-02-01");
    expect(url.searchParams.has("peer")).toBe(false);
    expect(url.searchParams.has("empty")).toBe(false);
  });
});

describe("NetworkManagementClient", () => {
  test("listConnections builds the ARM URL with api-version and auth header", async () => {
    const { fetch, calls } = mockFetch(() => json(CONNECTION_LIST));
    const client = new NetworkManagementClient({ fetch, accessToken: "token-value" });
    const result = await client.listConnections({ subscriptionId: SUB, resourceGroupName: RG });
    expect(result).toEqual(CONNECTION_LIST);
    const call = firstCall(calls);
    expect(call.method).toBe("GET");
    expect(call.url.origin).toBe("https://management.azure.com");
    expect(call.url.pathname).toBe(
      `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.Network/connections`
    );
    expect(call.url.searchParams.get("api-version")).toBe("2019-02-01");
    expect(call.headers.get("Authorization")).toBe("Bearer token-value");
  });

  test("getVirtualNetworkGateway encodes the gateway name path segment", async () => {
    const { fetch, calls } = mockFetch(() => json(GATEWAY));
    const client = createClient({ fetch });
    const result = await client.getVirtualNetworkGateway({
      subscriptionId: SUB,
      resourceGroupName: RG,
      virtualNetworkGatewayName: "vpn gw/1",
    });
    expect(result.properties?.vpnType).toBe("RouteBased");
    expect(firstCall(calls).url.pathname.endsWith("/virtualNetworkGateways/vpn%20gw%2F1")).toBe(true);
  });

  test("createOrUpdateVirtualNetworkGateway issues PUT with a JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json(GATEWAY));
    const client = new NetworkManagementClient({ fetch });
    await client.createOrUpdateVirtualNetworkGateway({
      subscriptionId: SUB,
      resourceGroupName: RG,
      virtualNetworkGatewayName: "vpngw",
      body: { location: "centralus", properties: { gatewayType: "Vpn" } },
    });
    const call = firstCall(calls);
    expect(call.method).toBe("PUT");
    expect(call.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(call.body ?? "{}")).toEqual({
      location: "centralus",
      properties: { gatewayType: "Vpn" },
    });
  });

  test("getAdvertisedRoutes sends the peer query parameter on POST", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [{ network: "10.0.0.0/16" }] }));
    const client = new NetworkManagementClient({ fetch });
    const routes = await client.getAdvertisedRoutes({
      subscriptionId: SUB,
      resourceGroupName: RG,
      virtualNetworkGatewayName: "vpngw",
      peer: "10.0.0.1",
    });
    expect(routes.value?.[0]?.network).toBe("10.0.0.0/16");
    const call = firstCall(calls);
    expect(call.method).toBe("POST");
    expect(call.url.searchParams.get("peer")).toBe("10.0.0.1");
    expect(call.url.pathname.endsWith("/getAdvertisedRoutes")).toBe(true);
  });

  test("deleteVirtualNetworkGateway tolerates an empty 204 response", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new NetworkManagementClient({ fetch });
    await expect(
      client.deleteVirtualNetworkGateway({
        subscriptionId: SUB,
        resourceGroupName: RG,
        virtualNetworkGatewayName: "vpngw",
      })
    ).resolves.toBeUndefined();
    expect(firstCall(calls).method).toBe("DELETE");
  });

  test("listVirtualNetworkGateways returns the paged gateway list", async () => {
    const { fetch } = mockFetch(() => json(GATEWAY_LIST));
    const client = new NetworkManagementClient({ fetch });
    const result = await client.listVirtualNetworkGateways({ subscriptionId: SUB, resourceGroupName: RG });
    expect(result.value?.[0]?.name).toBe("vpngw");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ title: "slow down" }, 429, { "Retry-After": "0" }) : json(GATEWAY_LIST)
    );
    const client = new NetworkManagementClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(
      client.listVirtualNetworkGateways({ subscriptionId: SUB, resourceGroupName: RG })
    ).resolves.toEqual(GATEWAY_LIST);
    expect(calls).toHaveLength(2);
  });

  test("surfaces ApiError when 503 retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ status: 503, title: "down" }, 503));
    const client = new NetworkManagementClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .listLocalNetworkGateways({ subscriptionId: SUB, resourceGroupName: RG })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ status: 503, title: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 4xx errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ status: 404, title: "missing" }, 404));
    const client = new NetworkManagementClient({ fetch, maxRetries: 3 });
    await expect(
      client.getLocalNetworkGateway({
        subscriptionId: SUB,
        resourceGroupName: RG,
        localNetworkGatewayName: "lgw",
      })
    ).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new NetworkManagementClient({ fetch, maxRetries: 0 });
    await expect(
      client.listVirtualNetworkGateways({ subscriptionId: SUB, resourceGroupName: RG })
    ).rejects.toThrow("Malformed JSON response");
  });

  test("rejects missing path parameters and unsupported protocols", () => {
    const ftp = new NetworkManagementClient({ baseUrl: "ftp://example.test" });
    expect(() => ftp.buildUrl("/subscriptions/{subscriptionId}", { subscriptionId: SUB })).toThrow(
      "Unsupported protocol"
    );
    const https = new NetworkManagementClient();
    expect(() => https.buildUrl("/subscriptions/{subscriptionId}")).toThrow(
      "Missing required path parameter"
    );
  });

  test("blocks SSRF via a protocol-relative template", () => {
    const client = new NetworkManagementClient({ baseUrl: "https://management.azure.com" });
    expect(() =>
      client.buildUrl("//evil.example.com/subscriptions/{subscriptionId}", { subscriptionId: SUB })
    ).toThrow("origin mismatch");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json(GATEWAY_LIST));
    const client = new NetworkManagementClient({
      fetch,
      maxRetries: 0,
      headers: { "X-Trace": "a\r\nX-Evil: 1" },
    });
    await expect(
      client.listVirtualNetworkGateways({ subscriptionId: SUB, resourceGroupName: RG })
    ).rejects.toThrow("Invalid CRLF sequence");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new NetworkManagementClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.listVirtualNetworkGateways({ subscriptionId: SUB, resourceGroupName: RG, signal: controller.signal })
    ).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one strict-Zod tool per OpenAPI operation", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(31);
    expect(new Set(keys).size).toBe(31);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("virtual_network_gateways_list handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(GATEWAY_LIST));
    const tools = createMcpTools(new NetworkManagementClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "virtual_network_gateways_list");
    if (!tool) throw new Error("virtual_network_gateways_list tool missing");
    const result = await tool.handler({ subscriptionId: SUB, resourceGroupName: RG });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(GATEWAY_LIST));
  });

  test("validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ status: 401, title: "unauthorized" }, 401));
    const server = createMcpServer(new NetworkManagementClient({ fetch }));
    const invalid = await server.callTool("virtual_network_gateways_get", {});
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("virtual_network_gateways_get", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      virtualNetworkGatewayName: "vpngw",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("rejects unknown fields on a strict schema", async () => {
    const server = createMcpServer(new NetworkManagementClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("virtual_network_gateways_list", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      extra: true,
    });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("Invalid input");
  });

  test("unknown tools error and listTools matches the catalogue", async () => {
    const server = createMcpServer(new NetworkManagementClient({ fetch: mockFetch(() => json({})).fetch }));
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(31);
    expect(server.name).toBe("apisguru-apis-azure.com-network-virtualnetworkgateway-2019-02-01-swagger");
  });

  test("delete handler serialises the empty result as null", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const tools = createMcpTools(new NetworkManagementClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "local_network_gateways_delete");
    if (!tool) throw new Error("local_network_gateways_delete tool missing");
    const result = await tool.handler({
      subscriptionId: SUB,
      resourceGroupName: RG,
      localNetworkGatewayName: "lgw",
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
    expect(firstCall(calls).method).toBe("DELETE");
  });
});
