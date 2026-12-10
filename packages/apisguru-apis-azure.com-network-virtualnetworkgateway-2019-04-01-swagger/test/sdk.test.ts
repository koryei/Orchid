import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";
import {
  API_VERSION,
  BGP_PEERS,
  CONNECTION,
  CONNECTION_LIST,
  CONNECTION_NAME,
  CONNECTION_PATH,
  CONNECTION_SHARED_KEY,
  DEVICE_SCRIPT,
  GATEWAY_ROUTES,
  IPSEC_PARAMETERS,
  LOCAL_GATEWAY,
  LOCAL_GATEWAY_LIST,
  LOCAL_GATEWAY_NAME,
  LOCAL_GATEWAY_PATH,
  NETWORK_BASE,
  RESOURCE_GROUP,
  SUB_ID,
  SUPPORTED_DEVICES,
  VPN_CLIENT_HEALTH,
  VPN_GATEWAY,
  VPN_GATEWAY_LIST,
  VPN_GATEWAY_NAME,
  VPN_GATEWAY_PATH,
} from "./fixtures";

const NETWORK_TEMPLATE = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network";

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

const CONNECTION_PARAMS = {
  resourceGroupName: RESOURCE_GROUP,
  virtualNetworkGatewayConnectionName: CONNECTION_NAME,
} as const;
const LOCAL_PARAMS = {
  resourceGroupName: RESOURCE_GROUP,
  localNetworkGatewayName: LOCAL_GATEWAY_NAME,
} as const;
const VPN_PARAMS = {
  resourceGroupName: RESOURCE_GROUP,
  virtualNetworkGatewayName: VPN_GATEWAY_NAME,
} as const;

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS).toHaveLength(32);
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(new Set(keys).size).toBe(32);
    expect(keys).toContain(
      `GET ${NETWORK_TEMPLATE}/virtualNetworkGateways/{virtualNetworkGatewayName}/connections`
    );
    expect(keys).toContain(
      `POST ${NETWORK_TEMPLATE}/connections/{virtualNetworkGatewayConnectionName}/sharedkey/reset`
    );
    expect(keys).toContain(`PUT ${NETWORK_TEMPLATE}/localNetworkGateways/{localNetworkGatewayName}`);
    expect(keys).toContain(`PATCH ${NETWORK_TEMPLATE}/connections/{virtualNetworkGatewayConnectionName}`);
    expect(keys).toContain(
      `POST ${NETWORK_TEMPLATE}/virtualNetworkGateways/{virtualNetworkGatewayName}/getBgpPeerStatus`
    );
  });
});

describe("OrchidClient", () => {
  test("listConnections hits the resource group connections path with api-version and bearer auth", async () => {
    const { fetch, calls } = mockFetch(() => json(CONNECTION_LIST));
    const client = new OrchidClient({ fetch, accessToken: "token-123", subscriptionId: SUB_ID });
    const result = await client.listConnections(RESOURCE_GROUP);
    expect(result).toEqual(CONNECTION_LIST);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url.origin).toBe("https://management.azure.com");
    expect(calls[0]?.url.pathname).toBe(`${NETWORK_BASE}/connections`);
    expect(calls[0]?.url.searchParams.get("api-version")).toBe(API_VERSION);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
  });

  test("getConnection interpolates the connection name into the path", async () => {
    const { fetch, calls } = mockFetch(() => json(CONNECTION));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const result = await client.getConnection(CONNECTION_PARAMS);
    expect(result.properties.connectionType).toBe("IPsec");
    expect(calls[0]?.url.pathname).toBe(CONNECTION_PATH);
    expect(calls[0]?.method).toBe("GET");
  });

  test("createOrUpdateConnection sends the PUT body as JSON", async () => {
    const { fetch, calls } = mockFetch(() => json(CONNECTION, 201));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const created = await client.createOrUpdateConnection(CONNECTION_PARAMS, CONNECTION);
    expect(created.name).toBe(CONNECTION_NAME);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(CONNECTION);
  });

  test("updateConnectionTags uses PATCH and deleteConnection tolerates a 204 response", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "DELETE" ? new Response(null, { status: 204 }) : json(CONNECTION)
    );
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const updated = await client.updateConnectionTags(CONNECTION_PARAMS, { tags: { a: "b" } });
    expect(updated.location).toBe("centralus");
    const deleted = await client.deleteConnection(CONNECTION_PARAMS);
    expect(deleted).toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["PATCH", "DELETE"]);
  });

  test("shared key operations target the sharedkey sub-paths", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/reset") ? json({ keyLength: 128 }) : json(CONNECTION_SHARED_KEY)
    );
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const key = await client.getConnectionSharedKey(CONNECTION_PARAMS);
    expect(key.value).toBe("AzureAbc123");
    await client.setConnectionSharedKey(CONNECTION_PARAMS, { value: "AzureAbc123" });
    const reset = await client.resetConnectionSharedKey(CONNECTION_PARAMS, { keyLength: 128 });
    expect(reset.keyLength).toBe(128);
    expect(calls.map((call) => `${call.method} ${call.url.pathname}`)).toEqual([
      `GET ${CONNECTION_PATH}/sharedkey`,
      `PUT ${CONNECTION_PATH}/sharedkey`,
      `POST ${CONNECTION_PATH}/sharedkey/reset`,
    ]);
  });

  test("local network gateway CRUD round-trips through the SDK", async () => {
    const { fetch, calls } = mockFetch((url, init) => {
      if (init?.method === "DELETE") {
        return new Response(null, { status: 202 });
      }
      if (url.pathname.endsWith("/localNetworkGateways")) {
        return json(LOCAL_GATEWAY_LIST);
      }
      return json(LOCAL_GATEWAY);
    });
    const client = createClient({ fetch, subscriptionId: SUB_ID });
    const listed = await client.listLocalNetworkGateways(RESOURCE_GROUP);
    expect(listed).toEqual(LOCAL_GATEWAY_LIST);
    await client.getLocalNetworkGateway(LOCAL_PARAMS);
    await client.updateLocalNetworkGatewayTags(LOCAL_PARAMS, { tags: { t: "v" } });
    await client.createOrUpdateLocalNetworkGateway(LOCAL_PARAMS, LOCAL_GATEWAY);
    await client.deleteLocalNetworkGateway(LOCAL_PARAMS);
    expect(calls.map((call) => call.method)).toEqual(["GET", "GET", "PATCH", "PUT", "DELETE"]);
    expect(calls[1]?.url.pathname).toBe(LOCAL_GATEWAY_PATH);
  });

  test("virtual network gateway list, get and connection listing use the gateway path", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/connections") ? json({ value: [] }) : json(VPN_GATEWAY_LIST)
    );
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const listed = await client.listVirtualNetworkGateways(RESOURCE_GROUP);
    expect(listed.value?.[0]?.name).toBe(VPN_GATEWAY_NAME);
    await client.getVirtualNetworkGateway(VPN_PARAMS);
    const connections = await client.listVirtualNetworkGatewayConnections(VPN_PARAMS);
    expect(connections.value).toEqual([]);
    expect(calls.map((call) => call.url.pathname)).toEqual([
      `${NETWORK_BASE}/virtualNetworkGateways`,
      VPN_GATEWAY_PATH,
      `${VPN_GATEWAY_PATH}/connections`,
    ]);
  });

  test("operations with query parameters forward peer and gatewayVip", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/getBgpPeerStatus") ? json(BGP_PEERS) : json(GATEWAY_ROUTES)
    );
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const routes = await client.getAdvertisedRoutes(VPN_PARAMS, "10.0.0.14");
    expect(routes.value?.[0]?.network).toBe("10.0.0.0/24");
    await client.getBgpPeerStatus(VPN_PARAMS, "10.0.0.14");
    expect(calls[0]?.url.searchParams.get("peer")).toBe("10.0.0.14");
    expect(calls[1]?.url.searchParams.get("peer")).toBe("10.0.0.14");
    expect(calls[0]?.url.searchParams.get("api-version")).toBe(API_VERSION);
  });

  test("vpn client package, profile and health helpers post to their sub-paths", async () => {
    const { fetch, calls } = mockFetch((url) => {
      if (url.pathname.endsWith("/getVpnClientConnectionHealth")) {
        return json(VPN_CLIENT_HEALTH);
      }
      if (url.pathname.endsWith("/supportedvpndevices")) {
        return json(SUPPORTED_DEVICES);
      }
      return json("https://portal.azure.com/profile");
    });
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const pkg = await client.generateVpnClientPackage(VPN_PARAMS, { processorArchitecture: "Amd64" });
    expect(pkg).toBe("https://portal.azure.com/profile");
    await client.generateVpnProfile(VPN_PARAMS, { authenticationMethod: "EAPTLS" });
    const health = await client.getVpnClientConnectionHealth(VPN_PARAMS);
    expect(health.value?.[0]?.vpnConnectionId).toBe("IKEv2_1e1cfe59");
    const devices = await client.supportedVpnDevices(VPN_PARAMS);
    expect(devices).toBe(SUPPORTED_DEVICES);
    expect(calls.every((call) => call.method === "POST")).toBe(true);
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
  });

  test("ipsec parameters and reset helpers return typed payloads", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/reset") ? json(VPN_GATEWAY) : json(IPSEC_PARAMETERS)
    );
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const read = await client.getVpnClientIpsecParameters(VPN_PARAMS);
    expect(read.pfsGroup).toBe("PFS2");
    const written = await client.setVpnClientIpsecParameters(VPN_PARAMS, IPSEC_PARAMETERS);
    expect(written.dhGroup).toBe("DHGroup2");
    const reset = await client.resetVirtualNetworkGateway(VPN_PARAMS, "10.0.0.1");
    expect(reset.name).toBe(VPN_GATEWAY_NAME);
    expect(calls[2]?.url.searchParams.get("gatewayVip")).toBe("10.0.0.1");
    await client.resetVpnClientSharedKey(VPN_PARAMS);
    expect(calls[3]?.url.pathname).toBe(`${VPN_GATEWAY_PATH}/resetvpnclientsharedkey`);
  });

  test("device configuration script posts the parameters body", async () => {
    const { fetch, calls } = mockFetch(() => json(DEVICE_SCRIPT));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const script = await client.vpnDeviceConfigurationScript(CONNECTION_PARAMS, {
      vendor: "Cisco",
      deviceFamily: "ISR",
      firmwareVersion: "IOS 15.1",
    });
    expect(script).toBe(DEVICE_SCRIPT);
    expect(calls[0]?.url.pathname).toBe(`${CONNECTION_PATH}/vpndeviceconfigurationscript`);
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      vendor: "Cisco",
      deviceFamily: "ISR",
      firmwareVersion: "IOS 15.1",
    });
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ code: "429" }, 429, { "Retry-After": "0" }) : json(VPN_GATEWAY)
    );
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getVirtualNetworkGateway(VPN_PARAMS)).resolves.toEqual(VPN_GATEWAY);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "ServiceUnavailable" }, 503));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listConnections(RESOURCE_GROUP).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "ServiceUnavailable" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 404 client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "NotFound" }, 404));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, maxRetries: 3 });
    await expect(client.getLocalNetworkGateway(LOCAL_PARAMS)).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, maxRetries: 0 });
    await expect(client.listVirtualNetworkGateways(RESOURCE_GROUP)).rejects.toThrow("Malformed JSON response");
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
    await expect(client.listConnections(RESOURCE_GROUP, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("resolves a lazily refreshed token once per request", async () => {
    const { fetch, calls } = mockFetch(() => json(VPN_GATEWAY));
    let refreshes = 0;
    const client = createClient({
      fetch,
      subscriptionId: SUB_ID,
      accessToken: async () => {
        refreshes += 1;
        return `token-${refreshes}`;
      },
    });
    await client.getVirtualNetworkGateway(VPN_PARAMS);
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

  test("connections list tool executes the SDK call and returns JSON text", async () => {
    const { fetch } = mockFetch(() => json(CONNECTION_LIST));
    const tools = createMcpTools(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const tool = tools.find((entry) => entry.name === "virtual_network_gateway_connections_list");
    if (!tool) {
      throw new Error("virtual_network_gateway_connections_list tool missing");
    }
    const result = await tool.handler({ subscriptionId: SUB_ID, resourceGroupName: RESOURCE_GROUP });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(CONNECTION_LIST));
  });

  test("connections get tool validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ code: "NotFound" }, 404));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const invalid = await server.callTool("virtual_network_gateway_connections_get", {
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      virtualNetworkGatewayConnectionName: "",
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("virtual_network_gateway_connections_get", {
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      virtualNetworkGatewayConnectionName: CONNECTION_NAME,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("gateway create, update tags and delete tools round-trip through the SDK", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "DELETE" ? new Response(null, { status: 204 }) : json(VPN_GATEWAY)
    );
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const base = {
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      virtualNetworkGatewayName: VPN_GATEWAY_NAME,
    };
    const created = await server.callTool("virtual_network_gateways_create_or_update", {
      ...base,
      virtualNetworkGateway: { location: "centralus", properties: { gatewayType: "Vpn" } },
    });
    expect(created.isError).toBeUndefined();
    expect(JSON.parse(created.content[0]?.text ?? "{}").name).toBe(VPN_GATEWAY_NAME);
    const updated = await server.callTool("virtual_network_gateways_update_tags", {
      ...base,
      parameters: { tags: { a: "b" } },
    });
    expect(updated.isError).toBeUndefined();
    const deleted = await server.callTool("virtual_network_gateways_delete", base);
    expect(deleted.isError).toBeUndefined();
    expect(deleted.content[0]?.text).toBe("null");
    expect(calls.map((call) => call.method)).toEqual(["PUT", "PATCH", "DELETE"]);
  });

  test("shared key and route tools dispatch to the right endpoints", async () => {
    const { fetch, calls } = mockFetch((url) => {
      if (url.pathname.endsWith("/sharedkey/reset")) {
        return json({ keyLength: 128 });
      }
      if (url.pathname.endsWith("/sharedkey")) {
        return json(CONNECTION_SHARED_KEY);
      }
      if (url.pathname.endsWith("/getAdvertisedRoutes")) {
        return json(GATEWAY_ROUTES);
      }
      return json(IPSEC_PARAMETERS);
    });
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const connectionBase = {
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      virtualNetworkGatewayConnectionName: CONNECTION_NAME,
    };
    const vpnBase = {
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      virtualNetworkGatewayName: VPN_GATEWAY_NAME,
    };
    const shared = await server.callTool("virtual_network_gateway_connections_get_shared_key", connectionBase);
    expect(shared.isError).toBeUndefined();
    const reset = await server.callTool("virtual_network_gateway_connections_reset_shared_key", {
      ...connectionBase,
      parameters: { keyLength: 128 },
    });
    expect(reset.isError).toBeUndefined();
    const routes = await server.callTool("virtual_network_gateways_get_advertised_routes", {
      ...vpnBase,
      peer: "10.0.0.14",
    });
    expect(routes.isError).toBeUndefined();
    const ipsec = await server.callTool("virtual_network_gateways_get_vpnclient_ipsec_parameters", vpnBase);
    expect(ipsec.isError).toBeUndefined();
    expect(calls.map((call) => call.url.pathname)).toEqual([
      `${CONNECTION_PATH}/sharedkey`,
      `${CONNECTION_PATH}/sharedkey/reset`,
      `${VPN_GATEWAY_PATH}/getAdvertisedRoutes`,
      `${VPN_GATEWAY_PATH}/getvpnclientipsecparameters`,
    ]);
    expect(calls[2]?.url.searchParams.get("peer")).toBe("10.0.0.14");
  });

  test("unknown tools return an error result and listTools enumerates every endpoint", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
