import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";
import {
  BGP_PEER_STATUS,
  CONNECTION,
  CONNECTION_LIST,
  CONNECTION_NAME,
  CONNECTION_PATH,
  CONNECTIONS_PATH,
  GATEWAY_NAME,
  GATEWAY_PATH,
  GATEWAYS_PATH,
  LOCAL_GATEWAY_NAME,
  LOCAL_GATEWAY_PATH,
  LOCAL_GATEWAYS_PATH,
  LOCAL_NETWORK_GATEWAY,
  LOCAL_NETWORK_GATEWAY_LIST,
  LOCATION,
  RESOURCE_GROUP,
  ROUTE_LIST,
  SHARED_KEY,
  SUB_ID,
  VIRTUAL_NETWORK_GATEWAY,
  VIRTUAL_NETWORK_GATEWAY_LIST,
} from "./fixtures";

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

const CONNECTION_PARAMS = { resourceGroupName: RESOURCE_GROUP, virtualNetworkGatewayConnectionName: CONNECTION_NAME };
const LOCAL_PARAMS = { resourceGroupName: RESOURCE_GROUP, localNetworkGatewayName: LOCAL_GATEWAY_NAME };
const GATEWAY_PARAMS = { resourceGroupName: RESOURCE_GROUP, virtualNetworkGatewayName: GATEWAY_NAME };

const NETWORK = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network";
const T_CONNECTIONS = `${NETWORK}/connections`;
const T_CONNECTION = `${T_CONNECTIONS}/{virtualNetworkGatewayConnectionName}`;
const T_LOCAL_GATEWAYS = `${NETWORK}/localNetworkGateways`;
const T_LOCAL_GATEWAY = `${T_LOCAL_GATEWAYS}/{localNetworkGatewayName}`;
const T_GATEWAYS = `${NETWORK}/virtualNetworkGateways`;
const T_GATEWAY = `${T_GATEWAYS}/{virtualNetworkGatewayName}`;

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation with a unique operationId", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toEqual([
      `GET ${T_CONNECTIONS}`,
      `DELETE ${T_CONNECTION}`,
      `GET ${T_CONNECTION}`,
      `PUT ${T_CONNECTION}`,
      `GET ${T_CONNECTION}/sharedkey`,
      `PUT ${T_CONNECTION}/sharedkey`,
      `POST ${T_CONNECTION}/sharedkey/reset`,
      `GET ${T_LOCAL_GATEWAYS}`,
      `DELETE ${T_LOCAL_GATEWAY}`,
      `GET ${T_LOCAL_GATEWAY}`,
      `PUT ${T_LOCAL_GATEWAY}`,
      `GET ${T_GATEWAYS}`,
      `DELETE ${T_GATEWAY}`,
      `GET ${T_GATEWAY}`,
      `PUT ${T_GATEWAY}`,
      `POST ${T_GATEWAY}/generatevpnclientpackage`,
      `POST ${T_GATEWAY}/getAdvertisedRoutes`,
      `POST ${T_GATEWAY}/getBgpPeerStatus`,
      `POST ${T_GATEWAY}/getLearnedRoutes`,
      `POST ${T_GATEWAY}/reset`,
    ]);
    expect(new Set(SDK_ENDPOINTS.map((entry) => entry.operationId)).size).toBe(20);
  });
});

describe("OrchidClient", () => {
  test("listConnections hits the connections path with api-version and bearer auth", async () => {
    const { fetch, calls } = mockFetch(() => json(CONNECTION_LIST));
    const client = new OrchidClient({ fetch, accessToken: "token-123", subscriptionId: SUB_ID });
    const result = await client.listConnections(RESOURCE_GROUP);
    expect(result).toEqual(CONNECTION_LIST);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url.origin).toBe("https://management.azure.com");
    expect(calls[0]?.url.pathname).toBe(CONNECTIONS_PATH);
    expect(calls[0]?.url.searchParams.get("api-version")).toBe("2016-12-01");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
  });

  test("getConnection interpolates the connection name into the path", async () => {
    const { fetch, calls } = mockFetch(() => json(CONNECTION));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const result = await client.getConnection(CONNECTION_PARAMS);
    expect(result.properties.connectionType).toBe("Vnet2Vnet");
    expect(calls[0]?.url.pathname).toBe(CONNECTION_PATH);
    expect(calls[0]?.method).toBe("GET");
  });

  test("createOrUpdateConnection sends the PUT body as JSON", async () => {
    const { fetch, calls } = mockFetch(() => json(CONNECTION, 201));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const created = await client.createOrUpdateConnection(CONNECTION_PARAMS, {
      location: LOCATION,
      properties: {
        connectionType: "IPsec",
        virtualNetworkGateway1: { location: LOCATION, properties: {} },
      },
    });
    expect(created.name).toBe(CONNECTION_NAME);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      location: LOCATION,
      properties: { connectionType: "IPsec", virtualNetworkGateway1: { location: LOCATION, properties: {} } },
    });
  });

  test("deleteConnection tolerates a 204 No Content response", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const deleted = await client.deleteConnection(CONNECTION_PARAMS);
    expect(deleted).toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.url.pathname).toBe(CONNECTION_PATH);
  });

  test("shared key get, set and reset target the sharedkey sub-paths", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/reset") ? json({ keyLength: 128 }) : json(SHARED_KEY)
    );
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const key = await client.getSharedKey(CONNECTION_PARAMS);
    expect(key.value).toBe("abc123");
    await client.setSharedKey(CONNECTION_PARAMS, { value: "new-key" });
    const reset = await client.resetSharedKey(CONNECTION_PARAMS, { keyLength: 128 });
    expect(reset.keyLength).toBe(128);
    expect(calls.map((call) => `${call.method} ${call.url.pathname}`)).toEqual([
      `GET ${CONNECTION_PATH}/sharedkey`,
      `PUT ${CONNECTION_PATH}/sharedkey`,
      `POST ${CONNECTION_PATH}/sharedkey/reset`,
    ]);
    expect(JSON.parse(calls[2]?.body ?? "{}")).toEqual({ keyLength: 128 });
  });

  test("local network gateway list, get, put and delete round-trip", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "DELETE" ? new Response(null, { status: 200 }) : json(LOCAL_NETWORK_GATEWAY)
    );
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const listed = mockFetch(() => json(LOCAL_NETWORK_GATEWAY_LIST));
    const listClient = new OrchidClient({ fetch: listed.fetch, subscriptionId: SUB_ID });
    expect((await listClient.listLocalNetworkGateways(RESOURCE_GROUP)).value).toHaveLength(1);
    await client.getLocalNetworkGateway(LOCAL_PARAMS);
    await client.createOrUpdateLocalNetworkGateway(LOCAL_PARAMS, LOCAL_NETWORK_GATEWAY);
    await client.deleteLocalNetworkGateway(LOCAL_PARAMS);
    expect(calls.map((call) => `${call.method} ${call.url.pathname}`)).toEqual([
      `GET ${LOCAL_GATEWAY_PATH}`,
      `PUT ${LOCAL_GATEWAY_PATH}`,
      `DELETE ${LOCAL_GATEWAY_PATH}`,
    ]);
    expect(listed.calls[0]?.url.pathname).toBe(LOCAL_GATEWAYS_PATH);
  });

  test("virtual network gateway list, get, put and delete round-trip", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "DELETE" ? new Response(null, { status: 202 }) : json(VIRTUAL_NETWORK_GATEWAY)
    );
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const listed = mockFetch(() => json(VIRTUAL_NETWORK_GATEWAY_LIST));
    const listClient = new OrchidClient({ fetch: listed.fetch, subscriptionId: SUB_ID });
    const listResult = await listClient.listVirtualNetworkGateways(RESOURCE_GROUP);
    expect(listResult.nextLink).toContain("page=2");
    await client.getVirtualNetworkGateway(GATEWAY_PARAMS);
    await client.createOrUpdateVirtualNetworkGateway(GATEWAY_PARAMS, VIRTUAL_NETWORK_GATEWAY);
    await client.deleteVirtualNetworkGateway(GATEWAY_PARAMS);
    expect(calls.map((call) => `${call.method} ${call.url.pathname}`)).toEqual([
      `GET ${GATEWAY_PATH}`,
      `PUT ${GATEWAY_PATH}`,
      `DELETE ${GATEWAY_PATH}`,
    ]);
    expect(listed.calls[0]?.url.pathname).toBe(GATEWAYS_PATH);
  });

  test("generateVpnClientPackage posts the architecture body", async () => {
    const { fetch, calls } = mockFetch(() => json("https://blob.example/package.zip", 202));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const url = await client.generateVpnClientPackage(GATEWAY_PARAMS, { ProcessorArchitecture: "Amd64" });
    expect(url).toBe("https://blob.example/package.zip");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url.pathname).toBe(`${GATEWAY_PATH}/generatevpnclientpackage`);
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ ProcessorArchitecture: "Amd64" });
  });

  test("route and BGP operations forward their query parameters", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/getBgpPeerStatus") ? json(BGP_PEER_STATUS) : json(ROUTE_LIST)
    );
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const advertised = await client.getAdvertisedRoutes(GATEWAY_PARAMS, "10.0.0.1");
    expect(advertised.value?.[0]?.network).toBe("10.2.0.0/16");
    const learned = await client.getLearnedRoutes(GATEWAY_PARAMS);
    expect(learned.value).toHaveLength(1);
    const bgp = await client.getBgpPeerStatus(GATEWAY_PARAMS, "10.0.0.1");
    expect(bgp.value?.[0]?.state).toBe("Connected");
    expect(calls[0]?.url.pathname).toBe(`${GATEWAY_PATH}/getAdvertisedRoutes`);
    expect(calls[0]?.url.searchParams.get("peer")).toBe("10.0.0.1");
    expect(calls[1]?.url.pathname).toBe(`${GATEWAY_PATH}/getLearnedRoutes`);
    expect(calls[1]?.url.searchParams.get("peer")).toBeNull();
    expect(calls[2]?.url.pathname).toBe(`${GATEWAY_PATH}/getBgpPeerStatus`);
    expect(calls[2]?.url.searchParams.get("peer")).toBe("10.0.0.1");
  });

  test("reset forwards the optional gatewayVip query parameter", async () => {
    const { fetch, calls } = mockFetch(() => json(VIRTUAL_NETWORK_GATEWAY));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const reset = await client.resetVirtualNetworkGateway(GATEWAY_PARAMS, "10.0.0.99");
    expect(reset.name).toBe(GATEWAY_NAME);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url.pathname).toBe(`${GATEWAY_PATH}/reset`);
    expect(calls[0]?.url.searchParams.get("gatewayVip")).toBe("10.0.0.99");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ code: "429" }, 429, { "Retry-After": "0" }) : json(VIRTUAL_NETWORK_GATEWAY)
    );
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getVirtualNetworkGateway(GATEWAY_PARAMS)).resolves.toEqual(VIRTUAL_NETWORK_GATEWAY);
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
    await expect(client.getConnection(CONNECTION_PARAMS)).rejects.toThrow("HTTP 404");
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

  test("rejects CRLF injection in header values", async () => {
    const { fetch } = mockFetch(() => json(CONNECTION_LIST));
    const client = new OrchidClient({
      fetch,
      subscriptionId: SUB_ID,
      headers: { "X-Trace": "value\r\nInjected: 1" },
      maxRetries: 0,
    });
    await expect(client.listConnections(RESOURCE_GROUP)).rejects.toThrow("Invalid CRLF sequence in header value");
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
    const { fetch, calls } = mockFetch(() => json(VIRTUAL_NETWORK_GATEWAY));
    let refreshes = 0;
    const client = createClient({
      fetch,
      subscriptionId: SUB_ID,
      accessToken: async () => {
        refreshes += 1;
        return `token-${refreshes}`;
      },
    });
    await client.getVirtualNetworkGateway(GATEWAY_PARAMS);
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

  test("connections_list handler executes the SDK call and returns JSON text", async () => {
    const { fetch } = mockFetch(() => json(CONNECTION_LIST));
    const tools = createMcpTools(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const tool = tools.find((entry) => entry.name === "connections_list");
    if (!tool) {
      throw new Error("connections_list tool missing");
    }
    const result = await tool.handler({ subscriptionId: SUB_ID, resourceGroupName: RESOURCE_GROUP });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(CONNECTION_LIST));
  });

  test("connections_get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ code: "NotFound" }, 404));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const invalid = await server.callTool("connections_get", {
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      virtualNetworkGatewayConnectionName: "",
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("connections_get", {
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      virtualNetworkGatewayConnectionName: CONNECTION_NAME,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("connection create and delete round-trip through the SDK", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "DELETE" ? new Response(null, { status: 204 }) : json(CONNECTION)
    );
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const base = {
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      virtualNetworkGatewayConnectionName: CONNECTION_NAME,
    };
    const created = await server.callTool("connections_create_or_update", {
      ...base,
      parameters: {
        location: LOCATION,
        properties: { connectionType: "Vnet2Vnet", virtualNetworkGateway1: { location: LOCATION, properties: {} } },
      },
    });
    expect(created.isError).toBeUndefined();
    expect(JSON.parse(created.content[0]?.text ?? "{}").name).toBe(CONNECTION_NAME);
    const deleted = await server.callTool("connections_delete", base);
    expect(deleted.isError).toBeUndefined();
    expect(deleted.content[0]?.text).toBe("null");
    expect(calls.map((call) => call.method)).toEqual(["PUT", "DELETE"]);
  });

  test("shared key tools dispatch to the right endpoints", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/reset") ? json({ keyLength: 128 }) : json(SHARED_KEY)
    );
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const base = {
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      virtualNetworkGatewayConnectionName: CONNECTION_NAME,
    };
    const got = await server.callTool("connections_get_shared_key", base);
    expect(got.isError).toBeUndefined();
    await server.callTool("connections_set_shared_key", { ...base, parameters: { value: "k2" } });
    const reset = await server.callTool("connections_reset_shared_key", { ...base, parameters: { keyLength: 128 } });
    expect(reset.isError).toBeUndefined();
    expect(calls.map((call) => `${call.method} ${call.url.pathname}`)).toEqual([
      `GET ${CONNECTION_PATH}/sharedkey`,
      `PUT ${CONNECTION_PATH}/sharedkey`,
      `POST ${CONNECTION_PATH}/sharedkey/reset`,
    ]);
    const tooLong = await server.callTool("connections_reset_shared_key", { ...base, parameters: { keyLength: 999 } });
    expect(tooLong.isError).toBe(true);
  });

  test("local network gateway tools dispatch to the right endpoints", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "DELETE" ? new Response(null, { status: 200 }) : json(LOCAL_NETWORK_GATEWAY)
    );
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const base = {
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      localNetworkGatewayName: LOCAL_GATEWAY_NAME,
    };
    await server.callTool("local_network_gateways_get", base);
    await server.callTool("local_network_gateways_create_or_update", {
      ...base,
      parameters: {
        location: LOCATION,
        properties: { gatewayIpAddress: "203.0.113.10", localNetworkAddressSpace: { addressPrefixes: ["10.1.0.0/16"] } },
      },
    });
    await server.callTool("local_network_gateways_delete", base);
    expect(calls.map((call) => `${call.method} ${call.url.pathname}`)).toEqual([
      `GET ${LOCAL_GATEWAY_PATH}`,
      `PUT ${LOCAL_GATEWAY_PATH}`,
      `DELETE ${LOCAL_GATEWAY_PATH}`,
    ]);
  });

  test("virtual network gateway tools dispatch to the right endpoints", async () => {
    const { fetch, calls } = mockFetch((url) => {
      if (url.pathname.endsWith("/generatevpnclientpackage")) return json("https://blob.example/pkg.zip", 202);
      if (url.pathname.endsWith("/getAdvertisedRoutes") || url.pathname.endsWith("/getLearnedRoutes")) {
        return json(ROUTE_LIST);
      }
      if (url.pathname.endsWith("/getBgpPeerStatus")) return json(BGP_PEER_STATUS);
      if (url.pathname.endsWith("/reset")) return json(VIRTUAL_NETWORK_GATEWAY);
      if (url.pathname.endsWith("/virtualNetworkGateways")) return json(VIRTUAL_NETWORK_GATEWAY_LIST);
      if (url.pathname === GATEWAY_PATH) return json(VIRTUAL_NETWORK_GATEWAY);
      return new Response(null, { status: 200 });
    });
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const base = {
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      virtualNetworkGatewayName: GATEWAY_NAME,
    };
    const listed = await server.callTool("virtual_network_gateways_list", {
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
    });
    expect(listed.isError).toBeUndefined();
    await server.callTool("virtual_network_gateways_get", base);
    await server.callTool("virtual_network_gateways_create_or_update", {
      ...base,
      parameters: { location: LOCATION, properties: { gatewayType: "Vpn", vpnType: "RouteBased" } },
    });
    await server.callTool("virtual_network_gateways_delete", base);
    const pkg = await server.callTool("virtual_network_gateways_generate_vpn_client_package", {
      ...base,
      parameters: { ProcessorArchitecture: "X86" },
    });
    expect(pkg.isError).toBeUndefined();
    const advertised = await server.callTool("virtual_network_gateways_get_advertised_routes", {
      ...base,
      peer: "10.0.0.1",
    });
    expect(advertised.isError).toBeUndefined();
    await server.callTool("virtual_network_gateways_get_bgp_peer_status", base);
    await server.callTool("virtual_network_gateways_get_learned_routes", base);
    await server.callTool("virtual_network_gateways_reset", { ...base, gatewayVip: "10.0.0.99" });
    expect(calls.map((call) => `${call.method} ${call.url.pathname}`)).toEqual([
      `GET ${GATEWAYS_PATH}`,
      `GET ${GATEWAY_PATH}`,
      `PUT ${GATEWAY_PATH}`,
      `DELETE ${GATEWAY_PATH}`,
      `POST ${GATEWAY_PATH}/generatevpnclientpackage`,
      `POST ${GATEWAY_PATH}/getAdvertisedRoutes`,
      `POST ${GATEWAY_PATH}/getBgpPeerStatus`,
      `POST ${GATEWAY_PATH}/getLearnedRoutes`,
      `POST ${GATEWAY_PATH}/reset`,
    ]);
    expect(calls[8]?.url.searchParams.get("gatewayVip")).toBe("10.0.0.99");
  });

  test("getAdvertisedRoutes requires the peer parameter", async () => {
    const { fetch } = mockFetch(() => json(ROUTE_LIST));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const missing = await server.callTool("virtual_network_gateways_get_advertised_routes", {
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      virtualNetworkGatewayName: GATEWAY_NAME,
    });
    expect(missing.isError).toBe(true);
  });

  test("unknown tools return an error result and listTools enumerates every endpoint", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
