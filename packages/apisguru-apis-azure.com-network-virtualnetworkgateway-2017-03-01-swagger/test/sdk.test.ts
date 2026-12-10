import { describe, expect, test } from "bun:test";
import {
  ApiError,
  SDK_ENDPOINTS,
  VirtualNetworkGatewayClient,
  buildPath,
  createClient,
  sanitizePathParam,
  type VirtualNetworkGateway,
} from "../src/client.js";
import {
  ConnectionsResetSharedKeyInput,
  MCP_TOOLS,
  VirtualNetworkGatewaysGenerateVpnClientPackageInput,
  VirtualNetworkGatewaysGetAdvertisedRoutesInput,
  createTools,
  findTool,
} from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
  body: string | undefined;
}

const GATEWAY: VirtualNetworkGateway = {
  id: "/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.Network/virtualNetworkGateways/gw-1",
  name: "gw-1",
  type: "Microsoft.Network/virtualNetworkGateways",
  location: "westus",
  properties: {
    provisioningState: "Succeeded",
    gatewayType: "Vpn",
    vpnType: "RouteBased",
    enableBgp: false,
    sku: { name: "VpnGw1", tier: "VpnGw1", capacity: 2 },
  },
};

const LOCAL_GATEWAY = {
  id: "/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.Network/localNetworkGateways/lng-1",
  name: "lng-1",
  type: "Microsoft.Network/localNetworkGateways",
  location: "westus",
  properties: {
    provisioningState: "Succeeded",
    gatewayIpAddress: "10.0.0.1",
    localNetworkAddressSpace: { addressPrefixes: ["10.1.0.0/16"] },
  },
};

const CONNECTION = {
  id: "/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.Network/connections/conn-1",
  name: "conn-1",
  type: "Microsoft.Network/connections",
  location: "westus",
  properties: {
    connectionType: "IPsec",
    enableBgp: false,
    routingWeight: 0,
    provisioningState: "Succeeded",
  },
};

function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function emptyResponse(status: number): Response {
  return new Response(null, { status });
}

function rawResponse(body: string, status = 200): Response {
  return new Response(body, { status, headers: { "Content-Type": "application/json" } });
}

function makeFetch(responses: Response[]): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const queue = [...responses];
  const impl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    calls.push({
      url: String(input),
      method: init?.method ?? "GET",
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    return queue.shift() ?? jsonResponse({ error: "unexpected call" }, 500);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

describe("endpoint manifest", () => {
  test("SDK_ENDPOINTS covers all 20 operations", () => {
    expect(SDK_ENDPOINTS.length).toBe(20);
  });

  test("MCP_TOOLS matches SDK_ENDPOINTS one to one", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    const sdkKeys = new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    for (const tool of MCP_TOOLS) {
      expect(sdkKeys.has(`${tool.method} ${tool.path}`)).toBe(true);
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.description.length).toBeGreaterThan(0);
    }
    expect(findTool("network_virtual_network_gateways_get")?.path).toBe(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworkGateways/{virtualNetworkGatewayName}"
    );
    expect(findTool("missing_tool")).toBeUndefined();
  });
});

describe("path handling", () => {
  test("buildPath substitutes every template parameter", () => {
    expect(
      buildPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/connections",
        { subscriptionId: "sub-1", resourceGroupName: "rg-1" }
      )
    ).toBe("/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.Network/connections");
  });

  test("buildPath throws on a missing parameter", () => {
    expect(() => buildPath("/subscriptions/{subscriptionId}", {})).toThrow("Missing required path parameter");
  });

  test("sanitizePathParam blocks traversal and keeps slashes between segments", () => {
    expect(sanitizePathParam("/subscriptions/abc/resourceGroups/rg")).toBe(
      "/subscriptions/abc/resourceGroups/rg"
    );
    expect(() => sanitizePathParam("../../etc/passwd")).toThrow("Unsafe path parameter");
    expect(() => sanitizePathParam("a%2eb")).toThrow("Unsafe path parameter");
    expect(() => sanitizePathParam("a\r\nb")).toThrow("Unsafe path parameter");
    expect(() => sanitizePathParam("")).toThrow("Unsafe path parameter");
  });
});

describe("VirtualNetworkGatewayClient", () => {
  test("listConnections calls the connections endpoint with api-version", async () => {
    const mock = makeFetch([jsonResponse({ value: [CONNECTION], nextLink: "next" })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.listConnections({ subscriptionId: "sub-1", resourceGroupName: "rg-1" });

    expect(result?.value?.[0]?.name).toBe("conn-1");
    const call = mock.calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(
      "/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.Network/connections"
    );
    expect(url.searchParams.get("api-version")).toBe("2017-03-01");
  });

  test("deleteConnection accepts 202 Accepted", async () => {
    const mock = makeFetch([emptyResponse(202)]);
    const client = createClient({ fetch: mock.fetch });
    await client.deleteConnection({
      subscriptionId: "sub-1",
      resourceGroupName: "rg-1",
      virtualNetworkGatewayConnectionName: "conn-1",
    });

    expect(mock.calls[0]?.method).toBe("DELETE");
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.Network/connections/conn-1"
    );
  });

  test("getConnection returns the connection", async () => {
    const mock = makeFetch([jsonResponse(CONNECTION)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.getConnection({
      subscriptionId: "sub-1",
      resourceGroupName: "rg-1",
      virtualNetworkGatewayConnectionName: "conn-1",
    });

    expect(result?.properties?.connectionType).toBe("IPsec");
  });

  test("createOrUpdateConnection PUTs the JSON body", async () => {
    const mock = makeFetch([jsonResponse(CONNECTION, 201)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.createOrUpdateConnection({
      subscriptionId: "sub-1",
      resourceGroupName: "rg-1",
      virtualNetworkGatewayConnectionName: "conn-1",
      body: { location: "westus", properties: { connectionType: "IPsec", virtualNetworkGateway1: GATEWAY } },
    });

    expect(result?.name).toBe("conn-1");
    const call = mock.calls[0];
    expect(call?.method).toBe("PUT");
    expect(call?.body).toBe(
      JSON.stringify({
        location: "westus",
        properties: { connectionType: "IPsec", virtualNetworkGateway1: GATEWAY },
      })
    );
  });

  test("getConnectionSharedKey reads the sharedkey sub-resource", async () => {
    const mock = makeFetch([jsonResponse({ value: "abc123" })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.getConnectionSharedKey({
      subscriptionId: "sub-1",
      resourceGroupName: "rg-1",
      virtualNetworkGatewayConnectionName: "conn-1",
    });

    expect(result?.value).toBe("abc123");
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.Network/connections/conn-1/sharedkey"
    );
  });

  test("setConnectionSharedKey PUTs the shared key body", async () => {
    const mock = makeFetch([jsonResponse({ value: "new-key" })]);
    const client = createClient({ fetch: mock.fetch });
    await client.setConnectionSharedKey({
      subscriptionId: "sub-1",
      resourceGroupName: "rg-1",
      virtualNetworkGatewayConnectionName: "conn-1",
      body: { value: "new-key" },
    });

    expect(mock.calls[0]?.method).toBe("PUT");
    expect(mock.calls[0]?.body).toBe(JSON.stringify({ value: "new-key" }));
  });

  test("resetConnectionSharedKey POSTs to the reset sub-resource", async () => {
    const mock = makeFetch([jsonResponse({ keyLength: 128 })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.resetConnectionSharedKey({
      subscriptionId: "sub-1",
      resourceGroupName: "rg-1",
      virtualNetworkGatewayConnectionName: "conn-1",
      body: { keyLength: 128 },
    });

    expect(result?.keyLength).toBe(128);
    expect(mock.calls[0]?.method).toBe("POST");
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.Network/connections/conn-1/sharedkey/reset"
    );
  });

  test("listLocalNetworkGateways returns the gateway list", async () => {
    const mock = makeFetch([jsonResponse({ value: [LOCAL_GATEWAY] })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.listLocalNetworkGateways({ subscriptionId: "sub-1", resourceGroupName: "rg-1" });

    expect(result?.value?.[0]?.properties?.gatewayIpAddress).toBe("10.0.0.1");
  });

  test("deleteLocalNetworkGateway accepts 204 NoContent", async () => {
    const mock = makeFetch([emptyResponse(204)]);
    const client = createClient({ fetch: mock.fetch });
    await client.deleteLocalNetworkGateway({
      subscriptionId: "sub-1",
      resourceGroupName: "rg-1",
      localNetworkGatewayName: "lng-1",
    });

    expect(mock.calls[0]?.method).toBe("DELETE");
  });

  test("getLocalNetworkGateway returns the gateway", async () => {
    const mock = makeFetch([jsonResponse(LOCAL_GATEWAY)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.getLocalNetworkGateway({
      subscriptionId: "sub-1",
      resourceGroupName: "rg-1",
      localNetworkGatewayName: "lng-1",
    });

    expect(result?.name).toBe("lng-1");
  });

  test("createOrUpdateLocalNetworkGateway PUTs the gateway body", async () => {
    const mock = makeFetch([jsonResponse(LOCAL_GATEWAY, 201)]);
    const client = createClient({ fetch: mock.fetch });
    await client.createOrUpdateLocalNetworkGateway({
      subscriptionId: "sub-1",
      resourceGroupName: "rg-1",
      localNetworkGatewayName: "lng-1",
      body: { location: "westus", properties: { gatewayIpAddress: "10.0.0.1" } },
    });

    expect(mock.calls[0]?.method).toBe("PUT");
    expect(mock.calls[0]?.body).toBe(
      JSON.stringify({ location: "westus", properties: { gatewayIpAddress: "10.0.0.1" } })
    );
  });

  test("listVirtualNetworkGateways returns the gateway list", async () => {
    const mock = makeFetch([jsonResponse({ value: [GATEWAY] })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.listVirtualNetworkGateways({ subscriptionId: "sub-1", resourceGroupName: "rg-1" });

    expect(result?.value?.[0]?.properties?.gatewayType).toBe("Vpn");
  });

  test("deleteVirtualNetworkGateway accepts 200", async () => {
    const mock = makeFetch([emptyResponse(200)]);
    const client = createClient({ fetch: mock.fetch });
    await client.deleteVirtualNetworkGateway({
      subscriptionId: "sub-1",
      resourceGroupName: "rg-1",
      virtualNetworkGatewayName: "gw-1",
    });

    expect(mock.calls[0]?.method).toBe("DELETE");
  });

  test("getVirtualNetworkGateway returns the gateway", async () => {
    const mock = makeFetch([jsonResponse(GATEWAY)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.getVirtualNetworkGateway({
      subscriptionId: "sub-1",
      resourceGroupName: "rg-1",
      virtualNetworkGatewayName: "gw-1",
    });

    expect(result?.properties?.sku?.name).toBe("VpnGw1");
  });

  test("createOrUpdateVirtualNetworkGateway PUTs the gateway body", async () => {
    const mock = makeFetch([jsonResponse(GATEWAY)]);
    const client = createClient({ fetch: mock.fetch });
    await client.createOrUpdateVirtualNetworkGateway({
      subscriptionId: "sub-1",
      resourceGroupName: "rg-1",
      virtualNetworkGatewayName: "gw-1",
      body: { location: "westus", properties: { gatewayType: "Vpn" } },
    });

    expect(mock.calls[0]?.method).toBe("PUT");
    expect(mock.calls[0]?.body).toContain("gatewayType");
  });

  test("generateVpnClientPackage posts the client parameters", async () => {
    const mock = makeFetch([jsonResponse("https://example.test/package.zip", 202)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.generateVpnClientPackage({
      subscriptionId: "sub-1",
      resourceGroupName: "rg-1",
      virtualNetworkGatewayName: "gw-1",
      body: { processorArchitecture: "Amd64" },
    });

    expect(result).toBe("https://example.test/package.zip");
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.Network/virtualNetworkGateways/gw-1/generatevpnclientpackage"
    );
  });

  test("getAdvertisedRoutes forwards the peer query parameter", async () => {
    const mock = makeFetch([jsonResponse({ value: [{ network: "10.0.0.0/16" }] })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.getAdvertisedRoutes({
      subscriptionId: "sub-1",
      resourceGroupName: "rg-1",
      virtualNetworkGatewayName: "gw-1",
      peer: "10.0.0.9",
    });

    expect(result?.value?.[0]?.network).toBe("10.0.0.0/16");
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.searchParams.get("peer")).toBe("10.0.0.9");
    expect(url.pathname.endsWith("/getAdvertisedRoutes")).toBe(true);
  });

  test("getBgpPeerStatus forwards an optional peer", async () => {
    const mock = makeFetch([jsonResponse({ value: [{ neighbor: "10.0.0.9", state: "Connected" }] })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.getBgpPeerStatus({
      subscriptionId: "sub-1",
      resourceGroupName: "rg-1",
      virtualNetworkGatewayName: "gw-1",
      peer: "10.0.0.9",
    });

    expect(result?.value?.[0]?.state).toBe("Connected");
    expect(new URL(mock.calls[0]?.url ?? "").searchParams.get("peer")).toBe("10.0.0.9");
  });

  test("getLearnedRoutes posts without query parameters", async () => {
    const mock = makeFetch([jsonResponse({ value: [{ origin: "EBgp" }] })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.getLearnedRoutes({
      subscriptionId: "sub-1",
      resourceGroupName: "rg-1",
      virtualNetworkGatewayName: "gw-1",
    });

    expect(result?.value?.[0]?.origin).toBe("EBgp");
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.searchParams.get("peer")).toBeNull();
    expect(url.pathname.endsWith("/getLearnedRoutes")).toBe(true);
  });

  test("resetVirtualNetworkGateway forwards gatewayVip", async () => {
    const mock = makeFetch([jsonResponse(GATEWAY)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.resetVirtualNetworkGateway({
      subscriptionId: "sub-1",
      resourceGroupName: "rg-1",
      virtualNetworkGatewayName: "gw-1",
      gatewayVip: "1.2.3.4",
    });

    expect(result?.name).toBe("gw-1");
    expect(new URL(mock.calls[0]?.url ?? "").searchParams.get("gatewayVip")).toBe("1.2.3.4");
  });

  test("retries a 429 response with Retry-After and then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "rate limited" }, 429, { "Retry-After": "0" }),
      jsonResponse({ value: [GATEWAY] }),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.listVirtualNetworkGateways({ subscriptionId: "sub-1", resourceGroupName: "rg-1" });

    expect(result?.value?.length).toBe(1);
    expect(mock.calls.length).toBe(2);
  });

  test("retries 503 twice before giving up and throws ApiError", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ error: "unavailable" }, 503),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });

    await expect(
      client.listVirtualNetworkGateways({ subscriptionId: "sub-1", resourceGroupName: "rg-1" })
    ).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError on a 404 without retrying", async () => {
    const mock = makeFetch([jsonResponse({ error: "not found" }, 404)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(
      client.getVirtualNetworkGateway({
        subscriptionId: "sub-1",
        resourceGroupName: "rg-1",
        virtualNetworkGatewayName: "gw-1",
      })
    ).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(1);
  });

  test("throws ApiError when a 200 response is malformed JSON", async () => {
    const mock = makeFetch([rawResponse("{not json")]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(
      client.listLocalNetworkGateways({ subscriptionId: "sub-1", resourceGroupName: "rg-1" })
    ).rejects.toBeInstanceOf(ApiError);
  });

  test("rejects an empty subscription id before issuing a request", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch });

    await expect(client.listConnections({ subscriptionId: "", resourceGroupName: "rg-1" })).rejects.toThrow(
      "subscriptionId is required"
    );
    expect(mock.calls.length).toBe(0);
  });

  test("rejects a CRLF header injection", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch, headers: { "x-test": "a\r\nb" } });

    await expect(
      client.listConnections({ subscriptionId: "sub-1", resourceGroupName: "rg-1" })
    ).rejects.toThrow("Invalid CRLF sequence in header value");
  });

  test("rejects a non-http base URL protocol", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = new VirtualNetworkGatewayClient({ fetch: mock.fetch, baseUrl: "file:///etc/passwd" });

    await expect(
      client.listConnections({ subscriptionId: "sub-1", resourceGroupName: "rg-1" })
    ).rejects.toThrow("Unsupported protocol");
  });
});

describe("MCP tool handlers", () => {
  test("connections_list handler validates input and calls the SDK", async () => {
    const mock = makeFetch([jsonResponse({ value: [CONNECTION] })]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "network_virtual_network_gateway_connections_list");
    expect(entry).toBeDefined();
    if (!entry) return;

    const parsed = entry.inputSchema.safeParse({ subscriptionId: "sub-1", resourceGroupName: "rg-1" });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await entry.handler(parsed.data);
    expect(result).toBeDefined();
    expect(mock.calls.length).toBe(1);
  });

  test("connections_create_or_update handler sends the connection body", async () => {
    const mock = makeFetch([jsonResponse(CONNECTION, 201)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "network_virtual_network_gateway_connections_create_or_update");
    expect(entry).toBeDefined();
    if (!entry) return;

    const parsed = entry.inputSchema.safeParse({
      subscriptionId: "sub-1",
      resourceGroupName: "rg-1",
      virtualNetworkGatewayConnectionName: "conn-1",
      body: { location: "westus", properties: { connectionType: "IPsec", virtualNetworkGateway1: GATEWAY } },
    });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    await entry.handler(parsed.data);
    expect(mock.calls[0]?.method).toBe("PUT");
    expect(mock.calls[0]?.body).toContain("IPsec");
  });

  test("local_network_gateways_delete handler resolves a 204", async () => {
    const mock = makeFetch([emptyResponse(204)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "network_local_network_gateways_delete");
    expect(entry).toBeDefined();
    if (!entry) return;

    const result = await entry.handler({
      subscriptionId: "sub-1",
      resourceGroupName: "rg-1",
      localNetworkGatewayName: "lng-1",
    });
    expect(result).toEqual({ deleted: true });
    expect(mock.calls[0]?.method).toBe("DELETE");
  });

  test("virtual_network_gateways_get handler returns the gateway", async () => {
    const mock = makeFetch([jsonResponse(GATEWAY)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "network_virtual_network_gateways_get");
    expect(entry).toBeDefined();
    if (!entry) return;

    const result = await entry.handler({
      subscriptionId: "sub-1",
      resourceGroupName: "rg-1",
      virtualNetworkGatewayName: "gw-1",
    });
    expect(result).toEqual(GATEWAY);
  });

  test("generate_vpn_client_package handler returns the package URL", async () => {
    const mock = makeFetch([jsonResponse("https://example.test/pkg.zip", 202)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "network_virtual_network_gateways_generate_vpn_client_package");
    expect(entry).toBeDefined();
    if (!entry) return;

    const result = await entry.handler({
      subscriptionId: "sub-1",
      resourceGroupName: "rg-1",
      virtualNetworkGatewayName: "gw-1",
      body: { processorArchitecture: "X86" },
    });
    expect(result).toEqual({ vpnClientPackageUrl: "https://example.test/pkg.zip" });
  });

  test("get_bgp_peer_status handler returns the peer statuses", async () => {
    const mock = makeFetch([jsonResponse({ value: [{ neighbor: "10.0.0.9", state: "Connected" }] })]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "network_virtual_network_gateways_get_bgp_peer_status");
    expect(entry).toBeDefined();
    if (!entry) return;

    const result = await entry.handler({
      subscriptionId: "sub-1",
      resourceGroupName: "rg-1",
      virtualNetworkGatewayName: "gw-1",
    });
    expect(result).toEqual({ value: [{ neighbor: "10.0.0.9", state: "Connected" }] });
  });

  test("reset handler forwards the gateway VIP", async () => {
    const mock = makeFetch([jsonResponse(GATEWAY)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "network_virtual_network_gateways_reset");
    expect(entry).toBeDefined();
    if (!entry) return;

    await entry.handler({
      subscriptionId: "sub-1",
      resourceGroupName: "rg-1",
      virtualNetworkGatewayName: "gw-1",
      gatewayVip: "1.2.3.4",
    });
    expect(new URL(mock.calls[0]?.url ?? "").searchParams.get("gatewayVip")).toBe("1.2.3.4");
  });
});

describe("Zod schemas", () => {
  test("VirtualNetworkGatewaysGenerateVpnClientPackageInput rejects unknown properties", () => {
    expect(
      VirtualNetworkGatewaysGenerateVpnClientPackageInput.safeParse({
        subscriptionId: "s",
        resourceGroupName: "rg",
        virtualNetworkGatewayName: "gw",
        body: { processorArchitecture: "Amd64" },
        unexpected: true,
      }).success
    ).toBe(false);
  });

  test("VirtualNetworkGatewaysGetAdvertisedRoutesInput requires the peer", () => {
    expect(
      VirtualNetworkGatewaysGetAdvertisedRoutesInput.safeParse({
        subscriptionId: "s",
        resourceGroupName: "rg",
        virtualNetworkGatewayName: "gw",
      }).success
    ).toBe(false);
    expect(
      VirtualNetworkGatewaysGetAdvertisedRoutesInput.safeParse({
        subscriptionId: "s",
        resourceGroupName: "rg",
        virtualNetworkGatewayName: "gw",
        peer: "10.0.0.9",
      }).success
    ).toBe(true);
  });

  test("ConnectionsResetSharedKeyInput enforces the 1..128 key length range", () => {
    const base = {
      subscriptionId: "s",
      resourceGroupName: "rg",
      virtualNetworkGatewayConnectionName: "conn",
    };
    expect(ConnectionsResetSharedKeyInput.safeParse({ ...base, body: { keyLength: 0 } }).success).toBe(false);
    expect(ConnectionsResetSharedKeyInput.safeParse({ ...base, body: { keyLength: 129 } }).success).toBe(false);
    expect(ConnectionsResetSharedKeyInput.safeParse({ ...base, body: { keyLength: 128 } }).success).toBe(true);
  });
});
