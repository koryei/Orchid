import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";
import {
  API_VERSION,
  BGP_PEERS,
  CONNECTION,
  CONNECTION_BODY,
  CONNECTION_PARAMS,
  CONNECTIONS,
  CONNECTION_PATH,
  CONNECTIONS_PATH,
  GATEWAY,
  GATEWAY_CONNECTIONS,
  GATEWAY_PARAMS,
  GATEWAY_PATH,
  GATEWAYS,
  LOCAL_GATEWAY,
  LOCAL_GATEWAYS,
  LOCAL_PARAMS,
  LOCAL_PATH,
  RG,
  RG_PARAMS,
  ROUTES,
  SHARED_KEY,
  VPN_CLIENT_PARAMS,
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

describe("SDK endpoint manifest", () => {
  test("covers all 23 OpenAPI operations with unique method/path pairs", () => {
    expect(SDK_ENDPOINTS).toHaveLength(23);
    const keys = new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    expect(keys.size).toBe(23);
    const ids = new Set(SDK_ENDPOINTS.map((entry) => entry.operationId));
    expect(ids.size).toBe(23);
    expect(ids.has("VirtualNetworkGatewayConnections_ResetSharedKey")).toBe(true);
    expect(ids.has("VirtualNetworkGateways_Reset")).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("connection CRUD targets the connections path with api-version and auth", async () => {
    const { fetch, calls } = mockFetch((url, init) => {
      if (init?.method === "DELETE") return new Response(null, { status: 204 });
      if (init?.method === "PUT") return json(CONNECTION, 201);
      return url.pathname.endsWith(CONNECTIONS_PATH) ? json(CONNECTIONS) : json(CONNECTION);
    });
    const client = new OrchidClient({ fetch, accessToken: "token-123" });

    const listed = await client.virtualNetworkGatewayConnectionsList(RG_PARAMS);
    expect(listed.value?.[0]?.name).toBe(CONNECTION.name);

    const fetched = await client.virtualNetworkGatewayConnectionsGet(CONNECTION_PARAMS);
    expect(fetched.properties.connectionType).toBe("Vnet2Vnet");

    const created = await client.virtualNetworkGatewayConnectionsCreateOrUpdate(CONNECTION_PARAMS, CONNECTION);
    expect(created.id).toBe(CONNECTION_PATH);

    const deleted = await client.virtualNetworkGatewayConnectionsDelete(CONNECTION_PARAMS);
    expect(deleted).toBeUndefined();

    expect(calls.map((call) => call.method)).toEqual(["GET", "GET", "PUT", "DELETE"]);
    expect(calls[0]?.url.pathname).toBe(CONNECTIONS_PATH);
    expect(calls[1]?.url.pathname).toBe(CONNECTION_PATH);
    expect(calls[3]?.url.pathname).toBe(CONNECTION_PATH);
    expect(calls[0]?.url.searchParams.get("api-version")).toBe(API_VERSION);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[2]?.headers.get("Content-Type")).toBe("application/json");
  });

  test("shared key endpoints use GET, PUT and POST on the sharedkey sub-paths", async () => {
    const { fetch, calls } = mockFetch(() => json(SHARED_KEY));
    const client = createClient({ fetch });
    const key = await client.virtualNetworkGatewayConnectionsGetSharedKey(CONNECTION_PARAMS);
    expect(key.value).toBe("abc123");
    await client.virtualNetworkGatewayConnectionsSetSharedKey(CONNECTION_PARAMS, { value: "abc123" });
    await client.virtualNetworkGatewayConnectionsResetSharedKey(CONNECTION_PARAMS, { keyLength: 128 });

    expect(calls.map((call) => call.method)).toEqual(["GET", "PUT", "POST"]);
    expect(calls.map((call) => call.url.pathname)).toEqual([
      `${CONNECTION_PATH}/sharedkey`,
      `${CONNECTION_PATH}/sharedkey`,
      `${CONNECTION_PATH}/sharedkey/reset`,
    ]);
    expect(JSON.parse(calls[2]?.body ?? "{}")).toEqual({ keyLength: 128 });
  });

  test("local network gateway operations hit the localNetworkGateways paths", async () => {
    const { fetch, calls } = mockFetch((url, init) => {
      if (init?.method === "DELETE") return new Response(null, { status: 200 });
      return url.pathname.endsWith(LOCAL_PATH) ? json(LOCAL_GATEWAY) : json(LOCAL_GATEWAYS);
    });
    const client = new OrchidClient({ fetch });
    const list = await client.localNetworkGatewaysList(RG_PARAMS);
    expect(list.value?.[0]?.name).toBe(LOCAL_GATEWAY.name);
    const got = await client.localNetworkGatewaysGet(LOCAL_PARAMS);
    expect(got.properties.gatewayIpAddress).toBe("10.1.2.3");
    await client.localNetworkGatewaysCreateOrUpdate(LOCAL_PARAMS, LOCAL_GATEWAY);
    await client.localNetworkGatewaysDelete(LOCAL_PARAMS);

    expect(calls.map((call) => call.method)).toEqual(["GET", "GET", "PUT", "DELETE"]);
    expect(calls[1]?.url.pathname).toBe(LOCAL_PATH);
    expect(calls[3]?.url.pathname).toBe(LOCAL_PATH);
  });

  test("virtual network gateway CRUD and connection listing work", async () => {
    const { fetch, calls } = mockFetch((url, init) => {
      if (init?.method === "DELETE") return new Response(null, { status: 202 });
      if (url.pathname.endsWith("/connections")) return json(GATEWAY_CONNECTIONS);
      return url.pathname.endsWith(GATEWAY_PATH) ? json(GATEWAY) : json(GATEWAYS);
    });
    const client = new OrchidClient({ fetch });
    const list = await client.virtualNetworkGatewaysList(RG_PARAMS);
    expect(list.value).toHaveLength(1);
    const got = await client.virtualNetworkGatewaysGet(GATEWAY_PARAMS);
    expect(got.properties.sku?.name).toBe("VpnGw1");
    const created = await client.virtualNetworkGatewaysCreateOrUpdate(GATEWAY_PARAMS, GATEWAY);
    expect(created.name).toBe(GATEWAY.name);
    const conns = await client.virtualNetworkGatewaysListConnections(GATEWAY_PARAMS);
    expect(conns.value?.[0]?.properties.connectionType).toBe("Vnet2Vnet");
    await client.virtualNetworkGatewaysDelete(GATEWAY_PARAMS);

    expect(calls.map((call) => call.method)).toEqual(["GET", "GET", "PUT", "GET", "DELETE"]);
    expect(calls[3]?.url.pathname).toBe(`${GATEWAY_PATH}/connections`);
  });

  test("gateway diagnostic and lifecycle actions build the right routes", async () => {
    const { fetch, calls } = mockFetch((url) => {
      if (url.pathname.endsWith("/getBgpPeerStatus")) return json(BGP_PEERS);
      if (
        url.pathname.endsWith("/generatevpnclientpackage") ||
        url.pathname.endsWith("/generatevpnprofile") ||
        url.pathname.endsWith("/getvpnprofilepackageurl")
      ) {
        return json("https://package.example/signed");
      }
      if (url.pathname.endsWith("/reset")) return json(GATEWAY);
      return json(ROUTES);
    });
    const client = new OrchidClient({ fetch });
    const advertised = await client.virtualNetworkGatewaysGetAdvertisedRoutes(GATEWAY_PARAMS, "10.2.0.1");
    expect(advertised.value?.[0]?.network).toBe("10.2.0.0/16");
    const learned = await client.virtualNetworkGatewaysGetLearnedRoutes(GATEWAY_PARAMS);
    expect(learned.value).toHaveLength(1);
    const peers = await client.virtualNetworkGatewaysGetBgpPeerStatus(GATEWAY_PARAMS, "10.2.0.1");
    expect(peers.value?.[0]?.state).toBe("Connected");
    const pkg = await client.virtualNetworkGatewaysGeneratevpnclientpackage(GATEWAY_PARAMS, VPN_CLIENT_PARAMS);
    expect(pkg).toBe("https://package.example/signed");
    const profile = await client.virtualNetworkGatewaysGenerateVpnProfile(GATEWAY_PARAMS, VPN_CLIENT_PARAMS);
    expect(profile).toBe("https://package.example/signed");
    const profileUrl = await client.virtualNetworkGatewaysGetVpnProfilePackageUrl(GATEWAY_PARAMS);
    expect(profileUrl).toBe("https://package.example/signed");
    const reset = await client.virtualNetworkGatewaysReset(GATEWAY_PARAMS, "10.0.0.4");
    expect(reset.name).toBe(GATEWAY.name);

    expect(calls.map((call) => call.method)).toEqual(["POST", "POST", "POST", "POST", "POST", "POST", "POST"]);
    expect(calls[0]?.url.searchParams.get("peer")).toBe("10.2.0.1");
    expect(calls[2]?.url.searchParams.get("peer")).toBe("10.2.0.1");
    expect(calls[6]?.url.searchParams.get("gatewayVip")).toBe("10.0.0.4");
    expect(calls.map((call) => call.url.pathname)).toEqual([
      `${GATEWAY_PATH}/getAdvertisedRoutes`,
      `${GATEWAY_PATH}/getLearnedRoutes`,
      `${GATEWAY_PATH}/getBgpPeerStatus`,
      `${GATEWAY_PATH}/generatevpnclientpackage`,
      `${GATEWAY_PATH}/generatevpnprofile`,
      `${GATEWAY_PATH}/getvpnprofilepackageurl`,
      `${GATEWAY_PATH}/reset`,
    ]);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ code: "429", message: "slow down" }, 429, { "Retry-After": "0" }) : json(GATEWAY)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.virtualNetworkGatewaysGet(GATEWAY_PARAMS)).resolves.toEqual(GATEWAY);
    expect(calls).toHaveLength(2);
  });

  test("surfaces ApiError after exhausting retries on 503 and does not retry 404", async () => {
    const failing = mockFetch(() => json({ code: "503", message: "down" }, 503));
    const client = new OrchidClient({ fetch: failing.fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.virtualNetworkGatewayConnectionsList(RG_PARAMS).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "503", message: "down" });
    }
    expect(failing.calls).toHaveLength(2);

    const notFound = mockFetch(() => json({ code: "NotFound" }, 404));
    const strict = new OrchidClient({ fetch: notFound.fetch, maxRetries: 3 });
    await expect(strict.localNetworkGatewaysGet(LOCAL_PARAMS)).rejects.toThrow("HTTP 404");
    expect(notFound.calls).toHaveLength(1);
  });

  test("rejects malformed JSON, unsafe paths, CRLF headers and non-http base URLs", async () => {
    const malformed = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch: malformed.fetch, maxRetries: 0 });
    await expect(client.virtualNetworkGatewaysList(RG_PARAMS)).rejects.toThrow("Malformed JSON response");

    expect(() => client.buildUrl("/subscriptions/{subscriptionId}/x", { subscriptionId: "../other" })).toThrow(
      "Unsafe path parameter"
    );
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}/x")).toThrow("Missing required path parameter");
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl(CONNECTIONS_PATH)).toThrow(
      "Unsupported protocol"
    );

    const injected = new OrchidClient({ fetch: mockFetch(() => json({})).fetch, headers: { "X-Bad": "a\r\nb" } });
    await expect(injected.virtualNetworkGatewaysList(RG_PARAMS)).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
  });

  test("forwards caller abort signals to the underlying fetch", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.virtualNetworkGatewaysList(RG_PARAMS, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });
});

describe("MCP server", () => {
  test("exposes one strict-schema tool per SDK endpoint", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    const keys = MCP_TOOLS.map((entry) => `${entry.method} ${entry.path}`);
    expect(new Set(keys)).toEqual(new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)));
    for (const entry of MCP_TOOLS) {
      expect(typeof entry.inputSchema.safeParse).toBe("function");
      expect(typeof entry.handler).toBe("function");
      expect(entry.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("connection tools execute the SDK calls and validate input", async () => {
    const { fetch, calls } = mockFetch(() => json(CONNECTIONS));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const list = tools.find((entry) => entry.name === "virtual_network_gateway_connections_list");
    if (!list) {
      throw new Error("list tool missing");
    }
    const ok = await list.handler(RG_PARAMS);
    expect(ok.isError).toBeUndefined();
    expect(JSON.parse(ok.content[0]?.text ?? "{}").value[0].name).toBe(CONNECTION.name);

    const invalid = await list.handler({ subscriptionId: "", resourceGroupName: RG });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url.pathname).toBe(CONNECTIONS_PATH);
  });

  test("create/update tools pass through the validated body", async () => {
    const { fetch, calls } = mockFetch(() => json(CONNECTION));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const create = tools.find((entry) => entry.name === "virtual_network_gateway_connections_create_or_update");
    if (!create) {
      throw new Error("create tool missing");
    }
    const rejected = await create.handler({ ...CONNECTION_PARAMS, body: { location: "eastus" } });
    expect(rejected.isError).toBe(true);

    const result = await create.handler({ ...CONNECTION_PARAMS, body: CONNECTION_BODY });
    expect(result.isError).toBeUndefined();
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(CONNECTION_BODY);
  });

  test("gateway route and reset tools reach their endpoints", async () => {
    const { fetch, calls } = mockFetch((url) => (url.pathname.endsWith("/reset") ? json(GATEWAY) : json(ROUTES)));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const advertised = await server.callTool("virtual_network_gateways_get_advertised_routes", {
      ...GATEWAY_PARAMS,
      peer: "10.2.0.1",
    });
    expect(advertised.isError).toBeUndefined();

    const missingPeer = await server.callTool("virtual_network_gateways_get_advertised_routes", GATEWAY_PARAMS);
    expect(missingPeer.isError).toBe(true);

    const reset = await server.callTool("virtual_network_gateways_reset", {
      ...GATEWAY_PARAMS,
      gatewayVip: "10.0.0.4",
    });
    expect(reset.isError).toBeUndefined();
    expect(JSON.parse(reset.content[0]?.text ?? "{}").name).toBe(GATEWAY.name);

    expect(calls.map((call) => call.url.pathname)).toEqual([
      `${GATEWAY_PATH}/getAdvertisedRoutes`,
      `${GATEWAY_PATH}/reset`,
    ]);
  });

  test("reset tool forwards an optional gateway VIP to the SDK", async () => {
    const { fetch, calls } = mockFetch(() => json(GATEWAY));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const reset = tools.find((entry) => entry.name === "virtual_network_gateways_reset");
    if (!reset) {
      throw new Error("reset tool missing");
    }
    const withoutVip = await reset.handler(GATEWAY_PARAMS);
    expect(withoutVip.isError).toBeUndefined();
    const withVip = await reset.handler({ ...GATEWAY_PARAMS, gatewayVip: "10.0.0.9" });
    expect(withVip.isError).toBeUndefined();
    expect(calls[0]?.url.searchParams.get("gatewayVip")).toBeNull();
    expect(calls[1]?.url.searchParams.get("gatewayVip")).toBe("10.0.0.9");
  });

  test("HTTP failures become tool errors and unknown tools are rejected", async () => {
    const { fetch } = mockFetch(() => json({ code: "NotFound", message: "not found" }, 404));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const failure = await server.callTool("virtual_network_gateways_get", GATEWAY_PARAMS);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);

    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
