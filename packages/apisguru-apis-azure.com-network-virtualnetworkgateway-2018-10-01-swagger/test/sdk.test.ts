import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type VirtualNetworkGateway,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

const SUB_ID = "subid";
const RG = "rg1";
const CONN = "connS2S";
const GW = "vpngw";
const LGW = "localgw";
const BASE = "https://management.azure.com";
const NET = `/subscriptions/${SUB_ID}/resourceGroups/${RG}/providers/Microsoft.Network`;
const GW_PATH = `${NET}/virtualNetworkGateways/${GW}`;
const GW_TEMPLATE = `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworkGateways/{virtualNetworkGatewayName}`;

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
    calls.push({
      url,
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

const GATEWAY_BODY = {
  location: "centralus",
  properties: {
    gatewayType: "Vpn",
    vpnType: "RouteBased",
    sku: { name: "VpnGw1", tier: "VpnGw1", capacity: 2 },
    ipConfigurations: [
      {
        name: "default",
        properties: {
          privateIPAllocationMethod: "Dynamic",
          publicIPAddress: { id: `${NET}/publicIPAddresses/vpngw-ip` },
          subnet: { id: `${NET}/virtualNetworks/vnet1/subnets/GatewaySubnet` },
        },
      },
    ],
    enableBgp: false,
    activeActive: false,
    bgpSettings: { asn: 65515, bgpPeeringAddress: "10.0.0.14", peerWeight: 0 },
  },
};

const GATEWAY_RESOURCE: VirtualNetworkGateway = {
  id: GW_PATH,
  name: GW,
  location: "centralus",
  properties: { gatewayType: "Vpn", vpnType: "RouteBased" },
};

const CONNECTION_BODY = {
  location: "centralus",
  properties: {
    connectionType: "IPsec",
    virtualNetworkGateway1: GATEWAY_BODY,
    localNetworkGateway2: { id: `${NET}/localNetworkGateways/${LGW}`, properties: {} },
    routingWeight: 0,
    sharedKey: "Abc123",
  },
};

const TAGS = { tags: { tag1: "value1" } };

describe("SDK endpoint manifest", () => {
  test("covers all 31 OpenAPI operations with unique method/path pairs", () => {
    expect(SDK_ENDPOINTS).toHaveLength(31);
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(new Set(keys).size).toBe(31);
    expect(new Set(SDK_ENDPOINTS.map((entry) => entry.operationId)).size).toBe(31);
    expect(keys).toContain(`GET ${GW_TEMPLATE}/connections`);
    expect(keys).toContain(
      `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/connections/{virtualNetworkGatewayConnectionName}/sharedkey/reset`
    );
  });
});

describe("OrchidClient", () => {
  test("listConnections sends bearer auth and api-version to the connections path", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch, accessToken: "token-123", subscriptionId: SUB_ID });
    const result = await client.listConnections({ resourceGroupName: RG });
    expect(result).toEqual({ value: [] });
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url.origin).toBe(BASE);
    expect(calls[0]?.url.pathname).toBe(`${NET}/connections`);
    expect(calls[0]?.url.searchParams.get("api-version")).toBe("2018-10-01");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
  });

  test("getVirtualNetworkGateway interpolates resource group and gateway name", async () => {
    const { fetch, calls } = mockFetch(() => json(GATEWAY_RESOURCE));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const gateway = await client.getVirtualNetworkGateway({ resourceGroupName: RG, virtualNetworkGatewayName: GW });
    expect(gateway.name).toBe(GW);
    expect(calls[0]?.url.pathname).toBe(GW_PATH);
    expect(calls[0]?.method).toBe("GET");
  });

  test("createOrUpdateVirtualNetworkGateway PUTs the JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json(GATEWAY_RESOURCE, 201));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const created = await client.createOrUpdateVirtualNetworkGateway(
      { resourceGroupName: RG, virtualNetworkGatewayName: GW },
      { properties: { gatewayType: "Vpn" } }
    );
    expect(created.name).toBe(GW);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ properties: { gatewayType: "Vpn" } });
  });

  test("delete tolerates a 204 No Content response and tags update uses PATCH", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "DELETE" ? new Response(null, { status: 204 }) : json(GATEWAY_RESOURCE)
    );
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const patched = await client.updateVirtualNetworkGatewayTags(
      { resourceGroupName: RG, virtualNetworkGatewayName: GW },
      TAGS
    );
    expect(patched.location).toBe("centralus");
    const deleted = await client.deleteVirtualNetworkGateway({ resourceGroupName: RG, virtualNetworkGatewayName: GW });
    expect(deleted).toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["PATCH", "DELETE"]);
  });

  test("connection shared key get/set/reset hit the right sub-paths", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/reset") ? json({ keyLength: 128 }, 202) : json({ value: "AzureAbc123" })
    );
    const client = createClient({ fetch, subscriptionId: SUB_ID });
    const params = { resourceGroupName: RG, virtualNetworkGatewayConnectionName: CONN };
    const key = await client.getConnectionSharedKey(params);
    expect(key.value).toBe("AzureAbc123");
    await client.setConnectionSharedKey(params, { value: "AzureAbc123" });
    const reset = await client.resetConnectionSharedKey(params, { keyLength: 128 });
    expect(reset.keyLength).toBe(128);
    expect(calls.map((call) => `${call.method} ${call.url.pathname}`)).toEqual([
      `GET ${NET}/connections/${CONN}/sharedkey`,
      `PUT ${NET}/connections/${CONN}/sharedkey`,
      `POST ${NET}/connections/${CONN}/sharedkey/reset`,
    ]);
  });

  test("connection create/update/delete round-trip through the SDK", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "DELETE"
        ? new Response(null, { status: 200 })
        : json({ name: CONN, properties: { connectionType: "IPsec" } })
    );
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const params = { resourceGroupName: RG, virtualNetworkGatewayConnectionName: CONN };
    await client.createOrUpdateConnection(params, CONNECTION_BODY);
    await client.updateConnectionTags(params, TAGS);
    await client.deleteConnection(params);
    expect(calls.map((call) => call.method)).toEqual(["PUT", "PATCH", "DELETE"]);
    expect(calls[0]?.url.pathname).toBe(`${NET}/connections/${CONN}`);
  });

  test("local network gateway CRUD uses the localNetworkGateways paths", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "DELETE"
        ? new Response(null, { status: 204 })
        : json({ properties: { gatewayIpAddress: "x.x.x.x" } })
    );
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const params = { resourceGroupName: RG, localNetworkGatewayName: LGW };
    await client.listLocalNetworkGateways({ resourceGroupName: RG });
    await client.getLocalNetworkGateway(params);
    await client.createOrUpdateLocalNetworkGateway(params, { properties: { gatewayIpAddress: "x.x.x.x" } });
    await client.updateLocalNetworkGatewayTags(params, TAGS);
    await client.deleteLocalNetworkGateway(params);
    expect(calls.map((call) => `${call.method} ${call.url.pathname}`)).toEqual([
      `GET ${NET}/localNetworkGateways`,
      `GET ${NET}/localNetworkGateways/${LGW}`,
      `PUT ${NET}/localNetworkGateways/${LGW}`,
      `PATCH ${NET}/localNetworkGateways/${LGW}`,
      `DELETE ${NET}/localNetworkGateways/${LGW}`,
    ]);
  });

  test("gateway diagnostic operations forward query parameters", async () => {
    const { fetch, calls } = mockFetch((url) => {
      if (url.pathname.endsWith("getBgpPeerStatus") || url.pathname.endsWith("getAdvertisedRoutes")) {
        return json({ value: [] });
      }
      if (url.pathname.endsWith("supportedvpndevices")) {
        return json("<RpVpnDeviceList />");
      }
      return new Response(null, { status: 202 });
    });
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const params = { resourceGroupName: RG, virtualNetworkGatewayName: GW };
    await client.getAdvertisedRoutes(params, "10.0.0.1");
    await client.getBgpPeerStatus(params, "10.0.0.2");
    await client.getLearnedRoutes(params);
    await client.resetVirtualNetworkGateway(params, "10.1.1.1");
    await client.resetVpnClientSharedKey(params);
    const xml = await client.supportedVpnDevices(params);
    expect(xml).toBe("<RpVpnDeviceList />");
    expect(calls[0]?.url.searchParams.get("peer")).toBe("10.0.0.1");
    expect(calls[1]?.url.searchParams.get("peer")).toBe("10.0.0.2");
    expect(calls[3]?.url.searchParams.get("gatewayVip")).toBe("10.1.1.1");
    expect(calls.map((call) => call.url.pathname)).toEqual([
      `${GW_PATH}/getAdvertisedRoutes`,
      `${GW_PATH}/getBgpPeerStatus`,
      `${GW_PATH}/getLearnedRoutes`,
      `${GW_PATH}/reset`,
      `${GW_PATH}/resetvpnclientsharedkey`,
      `${GW_PATH}/supportedvpndevices`,
    ]);
  });

  test("VPN package/profile and ipsec parameter operations post bodies", async () => {
    const { fetch, calls } = mockFetch((url) => {
      if (
        url.pathname.endsWith("getvpnclientipsecparameters") ||
        url.pathname.endsWith("setvpnclientipsecparameters")
      ) {
        return json({ saLifeTimeSeconds: 86473 });
      }
      return json("https://package-url");
    });
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const params = { resourceGroupName: RG, virtualNetworkGatewayName: GW };
    const pkg = await client.generateVpnClientPackage(params, { processorArchitecture: "Amd64" });
    expect(pkg).toBe("https://package-url");
    await client.generateVpnProfile(params, { authenticationMethod: "EAPTLS" });
    await client.getVpnClientIpsecParameters(params);
    await client.setVpnClientIpsecParameters(params, {
      saLifeTimeSeconds: 86473,
      saDataSizeKilobytes: 429497,
      ipsecEncryption: "AES256",
      ipsecIntegrity: "SHA256",
      ikeEncryption: "AES256",
      ikeIntegrity: "SHA384",
      dhGroup: "DHGroup2",
      pfsGroup: "PFS2",
    });
    await client.getVpnProfilePackageUrl(params);
    expect(calls.map((call) => call.method)).toEqual(["POST", "POST", "POST", "POST", "POST"]);
    expect(calls[1]?.url.pathname).toBe(`${GW_PATH}/generatevpnprofile`);
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ processorArchitecture: "Amd64" });
  });

  test("vpnDeviceConfigurationScript posts to the connection sub-path", async () => {
    const { fetch, calls } = mockFetch(() => json("! script"));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const script = await client.vpnDeviceConfigurationScript(
      { resourceGroupName: RG, virtualNetworkGatewayConnectionName: CONN },
      { vendor: "Cisco", deviceFamily: "ISR", firmwareVersion: "IOS 15.1" }
    );
    expect(script).toBe("! script");
    expect(calls[0]?.url.pathname).toBe(`${NET}/connections/${CONN}/vpndeviceconfigurationscript`);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ code: "429" }, 429, { "Retry-After": "0" }) : json(GATEWAY_RESOURCE)
    );
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, baseDelayMs: 1, maxRetries: 2 });
    await expect(
      client.getVirtualNetworkGateway({ resourceGroupName: RG, virtualNetworkGatewayName: GW })
    ).resolves.toEqual(GATEWAY_RESOURCE);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError once retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "Unavailable" } }, 503));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listVirtualNetworkGateways({ resourceGroupName: RG }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: "Unavailable" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 404 client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "NotFound" } }, 404));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, maxRetries: 3 });
    await expect(
      client.getLocalNetworkGateway({ resourceGroupName: RG, localNetworkGatewayName: LGW })
    ).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, maxRetries: 0 });
    await expect(client.listVirtualNetworkGateways({ resourceGroupName: RG })).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("blocks path traversal, missing parameters and non-http base URLs", () => {
    const client = new OrchidClient({ subscriptionId: SUB_ID });
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}/x", { subscriptionId: "../other" })).toThrow(
      "Unsafe path parameter"
    );
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}/x", { subscriptionId: "a/b" })).toThrow(
      "Unsafe path parameter"
    );
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}/x", { subscriptionId: "" })).toThrow(
      "Missing required path parameter"
    );
    const ftpClient = new OrchidClient({ baseUrl: "ftp://example.test", subscriptionId: SUB_ID });
    expect(() => ftpClient.buildUrl("/connections")).toThrow("Unsupported protocol");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, subscriptionId: SUB_ID, maxRetries: 0 });
    await expect(client.listConnections({ resourceGroupName: RG }, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });

  test("resolves a lazily refreshed token once per request", async () => {
    const { fetch, calls } = mockFetch(() => json(GATEWAY_RESOURCE));
    let refreshes = 0;
    const client = createClient({
      fetch,
      subscriptionId: SUB_ID,
      accessToken: async () => {
        refreshes += 1;
        return `token-${refreshes}`;
      },
    });
    await client.getVirtualNetworkGateway({ resourceGroupName: RG, virtualNetworkGatewayName: GW });
    expect(refreshes).toBe(1);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
    expect(new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).size).toBe(SDK_ENDPOINTS.length);
  });

  test("virtual_network_gateways_list handler executes the SDK call and returns JSON text", async () => {
    const { fetch } = mockFetch(() => json({ value: [GATEWAY_RESOURCE] }));
    const tools = createMcpTools(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const tool = tools.find((entry) => entry.name === "virtual_network_gateways_list");
    if (!tool) {
      throw new Error("virtual_network_gateways_list tool missing");
    }
    const result = await tool.handler({ subscriptionId: SUB_ID, resourceGroupName: RG });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}").value).toHaveLength(1);
  });

  test("virtual_network_gateways_get validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "NotFound" } }, 404));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const invalid = await server.callTool("virtual_network_gateways_get", { resourceGroupName: RG });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("virtual_network_gateways_get", {
      subscriptionId: SUB_ID,
      resourceGroupName: RG,
      virtualNetworkGatewayName: GW,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("connection create, tag update and delete round-trip through the SDK", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "DELETE" ? new Response(null, { status: 200 }) : json({ name: CONN })
    );
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const base = {
      subscriptionId: SUB_ID,
      resourceGroupName: RG,
      virtualNetworkGatewayConnectionName: CONN,
    };
    const created = await server.callTool("virtual_network_gateway_connections_create_or_update", {
      ...base,
      connection: CONNECTION_BODY,
    });
    expect(created.isError).toBeUndefined();
    expect(JSON.parse(created.content[0]?.text ?? "{}").name).toBe(CONN);
    const patched = await server.callTool("virtual_network_gateway_connections_update_tags", {
      ...base,
      parameters: TAGS,
    });
    expect(patched.isError).toBeUndefined();
    const deleted = await server.callTool("virtual_network_gateway_connections_delete", base);
    expect(deleted.isError).toBeUndefined();
    expect(deleted.content[0]?.text).toBe("null");
    expect(calls.map((call) => call.method)).toEqual(["PUT", "PATCH", "DELETE"]);
  });

  test("shared key tools dispatch to the right endpoints", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/reset") ? json({ keyLength: 128 }, 202) : json({ value: "AzureAbc123" })
    );
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const base = {
      subscriptionId: SUB_ID,
      resourceGroupName: RG,
      virtualNetworkGatewayConnectionName: CONN,
    };
    const read = await server.callTool("virtual_network_gateway_connections_get_shared_key", base);
    expect(read.isError).toBeUndefined();
    await server.callTool("virtual_network_gateway_connections_set_shared_key", {
      ...base,
      connectionSharedKey: { value: "AzureAbc123" },
    });
    await server.callTool("virtual_network_gateway_connections_reset_shared_key", {
      ...base,
      parameters: { keyLength: 128 },
    });
    expect(calls.map((call) => call.url.pathname)).toEqual([
      `${NET}/connections/${CONN}/sharedkey`,
      `${NET}/connections/${CONN}/sharedkey`,
      `${NET}/connections/${CONN}/sharedkey/reset`,
    ]);
  });

  test("unknown tools return an error result and listTools enumerates every endpoint", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
