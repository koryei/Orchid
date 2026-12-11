import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";
import {
  CONNECTION_ID,
  CONNECTION_NAME,
  GATEWAY,
  GATEWAY_NAME,
  GATEWAY_PATH,
  GATEWAYS,
  HUB,
  HUB_CONNECTION,
  HUB_NAME,
  HUB_PATH,
  HUBS,
  RG,
  RG_GATEWAYS_PATH,
  RG_HUBS_PATH,
  RG_SITES_PATH,
  RG_WANS_PATH,
  SITE,
  SITE_NAME,
  SITE_PATH,
  SITES,
  SUB_GATEWAYS_PATH,
  SUB_HUBS_PATH,
  SUB_ID,
  SUB_SITES_PATH,
  SUB_WANS_PATH,
  TAGS_BODY,
  VPN_CONNECTION,
  VPN_CONNECTION_PATH,
  VPN_CONNECTIONS,
  WAN,
  WAN_CONFIG_PATH,
  WAN_NAME,
  WAN_PATH,
  WANS,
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

const RG_PARAMS = { subscriptionId: SUB_ID, resourceGroupName: RG };
const HUB_PARAMS = { ...RG_PARAMS, virtualHubName: HUB_NAME };
const WAN_PARAMS = { ...RG_PARAMS, virtualWanName: WAN_NAME };
const GATEWAY_PARAMS = { ...RG_PARAMS, gatewayName: GATEWAY_NAME };
const CONNECTION_PARAMS = { ...GATEWAY_PARAMS, connectionName: CONNECTION_NAME };
const SITE_PARAMS = { ...RG_PARAMS, vpnSiteName: SITE_NAME };
const SUB_PARAMS = { subscriptionId: SUB_ID };

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation with unique method/path pairs", () => {
    expect(SDK_ENDPOINTS).toHaveLength(31);
    const ids = new Set(SDK_ENDPOINTS.map((entry) => entry.operationId));
    expect(ids.size).toBe(SDK_ENDPOINTS.length);
    const keys = new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    expect(keys.size).toBe(SDK_ENDPOINTS.length);
    for (const operationId of [
      "VirtualHubs_List",
      "VirtualWANs_List",
      "VpnGateways_List",
      "VpnSites_List",
      "VirtualHubs_ListByResourceGroup",
      "VirtualHubs_Delete",
      "VirtualHubs_Get",
      "VirtualHubs_UpdateTags",
      "VirtualHubs_CreateOrUpdate",
      "HubVirtualNetworkConnections_List",
      "HubVirtualNetworkConnections_Get",
      "VirtualWANs_ListByResourceGroup",
      "VirtualWANs_Delete",
      "VirtualWANs_Get",
      "VirtualWANs_UpdateTags",
      "VirtualWANs_CreateOrUpdate",
      "VpnSitesConfiguration_Download",
      "VpnGateways_ListByResourceGroup",
      "VpnGateways_Delete",
      "VpnGateways_Get",
      "VpnGateways_UpdateTags",
      "VpnGateways_CreateOrUpdate",
      "VpnConnections_ListByVpnGateway",
      "VpnConnections_Delete",
      "VpnConnections_Get",
      "VpnConnections_CreateOrUpdate",
      "VpnSites_ListByResourceGroup",
      "VpnSites_Delete",
      "VpnSites_Get",
      "VpnSites_UpdateTags",
      "VpnSites_CreateOrUpdate",
    ]) {
      expect(ids.has(operationId)).toBe(true);
    }
  });
});

describe("OrchidClient", () => {
  test("subscription level list operations target their provider paths", async () => {
    const { fetch, calls } = mockFetch((url) => {
      if (url.pathname === SUB_WANS_PATH) return json(WANS);
      if (url.pathname === SUB_GATEWAYS_PATH) return json(GATEWAYS);
      if (url.pathname === SUB_SITES_PATH) return json(SITES);
      return json(HUBS);
    });
    const client = new OrchidClient({ fetch, accessToken: "token-123" });
    expect((await client.virtualHubsList(SUB_PARAMS)).value).toHaveLength(1);
    expect((await client.virtualWansList(SUB_PARAMS)).value).toHaveLength(1);
    expect((await client.vpnGatewaysList(SUB_PARAMS)).value).toHaveLength(1);
    expect((await client.vpnSitesList(SUB_PARAMS)).value).toHaveLength(1);
    expect(calls.map((call) => call.url.pathname)).toEqual([
      SUB_HUBS_PATH,
      SUB_WANS_PATH,
      SUB_GATEWAYS_PATH,
      SUB_SITES_PATH,
    ]);
    expect(calls[0]?.url.searchParams.get("api-version")).toBe("2018-06-01");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
  });

  test("resource group list operations interpolate the resource group", async () => {
    const { fetch, calls } = mockFetch((url) => {
      if (url.pathname === RG_WANS_PATH) return json(WANS);
      if (url.pathname === RG_GATEWAYS_PATH) return json(GATEWAYS);
      if (url.pathname === RG_SITES_PATH) return json(SITES);
      return json(HUBS);
    });
    const client = createClient({ fetch });
    expect((await client.virtualHubsListByResourceGroup(RG_PARAMS)).value?.[0]?.name).toBe(HUB_NAME);
    expect((await client.virtualWansListByResourceGroup(RG_PARAMS)).value?.[0]?.name).toBe(WAN_NAME);
    expect((await client.vpnGatewaysListByResourceGroup(RG_PARAMS)).value?.[0]?.name).toBe(GATEWAY_NAME);
    expect((await client.vpnSitesListByResourceGroup(RG_PARAMS)).value?.[0]?.name).toBe(SITE_NAME);
    expect(calls.map((call) => call.url.pathname)).toEqual([
      RG_HUBS_PATH,
      RG_WANS_PATH,
      RG_GATEWAYS_PATH,
      RG_SITES_PATH,
    ]);
  });

  test("virtual hub CRUD operations use the hub scoped path", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "DELETE" ? new Response(null, { status: 204 }) : json(HUB)
    );
    const client = new OrchidClient({ fetch });
    expect((await client.virtualHubsGet(HUB_PARAMS)).name).toBe(HUB_NAME);
    expect((await client.virtualHubsCreateOrUpdate(HUB_PARAMS, HUB)).name).toBe(HUB_NAME);
    expect((await client.virtualHubsUpdateTags(HUB_PARAMS, TAGS_BODY)).name).toBe(HUB_NAME);
    expect(await client.virtualHubsDelete(HUB_PARAMS)).toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["GET", "PUT", "PATCH", "DELETE"]);
    expect(calls.map((call) => call.url.pathname)).toEqual([HUB_PATH, HUB_PATH, HUB_PATH, HUB_PATH]);
    expect(JSON.parse(calls[2]?.body ?? "{}")).toEqual(TAGS_BODY);
  });

  test("hub virtual network connection list and get operations", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith(`/${CONNECTION_ID}`) ? json(HUB_CONNECTION) : json({ value: [HUB_CONNECTION] })
    );
    const client = new OrchidClient({ fetch });
    expect((await client.hubVirtualNetworkConnectionsList(HUB_PARAMS)).value).toHaveLength(1);
    const connection = await client.hubVirtualNetworkConnectionsGet({
      ...HUB_PARAMS,
      connectionName: CONNECTION_ID,
    });
    expect(connection.name).toBe(CONNECTION_ID);
    expect(calls.map((call) => call.url.pathname)).toEqual([
      `${HUB_PATH}/hubVirtualNetworkConnections`,
      `${HUB_PATH}/hubVirtualNetworkConnections/${CONNECTION_ID}`,
    ]);
  });

  test("virtual WAN operations keep the spec path casing per route", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "DELETE" ? new Response(null, { status: 204 }) : json(WAN)
    );
    const client = new OrchidClient({ fetch });
    expect((await client.virtualWansGet(WAN_PARAMS)).name).toBe(WAN_NAME);
    expect((await client.virtualWansCreateOrUpdate(WAN_PARAMS, WAN)).name).toBe(WAN_NAME);
    expect((await client.virtualWansUpdateTags(WAN_PARAMS, TAGS_BODY)).name).toBe(WAN_NAME);
    expect(await client.virtualWansDelete(WAN_PARAMS)).toBeUndefined();
    expect(calls.map((call) => call.url.pathname)).toEqual([WAN_PATH, WAN_PATH, WAN_PATH, WAN_PATH]);
  });

  test("vpn configuration download posts the body to the download route", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const client = new OrchidClient({ fetch });
    await client.vpnSitesConfigurationDownload(WAN_PARAMS, {
      outputBlobSasUrl: "https://example.test/blob",
      vpnSites: [{ id: SITE_PATH }],
    });
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url.pathname).toBe(WAN_CONFIG_PATH);
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      outputBlobSasUrl: "https://example.test/blob",
      vpnSites: [{ id: SITE_PATH }],
    });
  });

  test("vpn gateway operations use the gateway scoped path", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "DELETE" ? new Response(null, { status: 204 }) : json(GATEWAY)
    );
    const client = new OrchidClient({ fetch });
    expect((await client.vpnGatewaysGet(GATEWAY_PARAMS)).name).toBe(GATEWAY_NAME);
    expect((await client.vpnGatewaysCreateOrUpdate(GATEWAY_PARAMS, GATEWAY)).name).toBe(GATEWAY_NAME);
    expect((await client.vpnGatewaysUpdateTags(GATEWAY_PARAMS, TAGS_BODY)).name).toBe(GATEWAY_NAME);
    expect(await client.vpnGatewaysDelete(GATEWAY_PARAMS)).toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["GET", "PUT", "PATCH", "DELETE"]);
    expect(calls.map((call) => call.url.pathname)).toEqual([GATEWAY_PATH, GATEWAY_PATH, GATEWAY_PATH, GATEWAY_PATH]);
  });

  test("vpn connection operations use the connection scoped path", async () => {
    const { fetch, calls } = mockFetch((url, init) => {
      if (init?.method === "DELETE") return new Response(null, { status: 204 });
      if (url.pathname.endsWith("/vpnConnections")) return json(VPN_CONNECTIONS);
      return json(VPN_CONNECTION);
    });
    const client = new OrchidClient({ fetch });
    expect((await client.vpnConnectionsListByVpnGateway(GATEWAY_PARAMS)).value).toHaveLength(1);
    expect((await client.vpnConnectionsGet(CONNECTION_PARAMS)).name).toBe(CONNECTION_NAME);
    expect((await client.vpnConnectionsCreateOrUpdate(CONNECTION_PARAMS, VPN_CONNECTION)).name).toBe(CONNECTION_NAME);
    expect(await client.vpnConnectionsDelete(CONNECTION_PARAMS)).toBeUndefined();
    expect(calls.map((call) => call.url.pathname)).toEqual([
      `${GATEWAY_PATH}/vpnConnections`,
      VPN_CONNECTION_PATH,
      VPN_CONNECTION_PATH,
      VPN_CONNECTION_PATH,
    ]);
  });

  test("vpn site operations use the site scoped path", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "DELETE" ? new Response(null, { status: 204 }) : json(SITE)
    );
    const client = new OrchidClient({ fetch });
    expect((await client.vpnSitesGet(SITE_PARAMS)).name).toBe(SITE_NAME);
    expect((await client.vpnSitesCreateOrUpdate(SITE_PARAMS, SITE)).name).toBe(SITE_NAME);
    expect((await client.vpnSitesUpdateTags(SITE_PARAMS, TAGS_BODY)).name).toBe(SITE_NAME);
    expect(await client.vpnSitesDelete(SITE_PARAMS)).toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["GET", "PUT", "PATCH", "DELETE"]);
    expect(calls.map((call) => call.url.pathname)).toEqual([SITE_PATH, SITE_PATH, SITE_PATH, SITE_PATH]);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ code: "429", message: "slow down" }, 429, { "Retry-After": "0" }) : json(HUB)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.virtualHubsGet(HUB_PARAMS)).resolves.toEqual(HUB);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError once retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "503", message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.virtualHubsList(SUB_PARAMS).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "503", message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 404 client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "NotFound", message: "missing" }, 404));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.vpnSitesGet(SITE_PARAMS)).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.virtualHubsList(SUB_PARAMS)).rejects.toThrow("Malformed JSON response");
  });

  test("blocks path traversal, missing params and non-http base URLs", () => {
    const client = new OrchidClient();
    expect(() =>
      client.buildUrl("/subscriptions/{subscriptionId}/providers/Microsoft.Network", {
        subscriptionId: "../other",
      })
    ).toThrow("Unsafe path parameter");
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}/x")).toThrow("Missing required path parameter");
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl(SUB_HUBS_PATH)).toThrow(
      "Unsupported protocol"
    );
  });

  test("rejects CRLF header injection", async () => {
    const clean = new OrchidClient({ headers: { "X-Test": "ok" } });
    expect(clean.buildUrl(SUB_HUBS_PATH).toString()).toContain(SUB_HUBS_PATH);

    const { fetch, calls } = mockFetch(() => json(HUBS));
    const injected = new OrchidClient({ fetch, headers: { "X-Bad": "a\r\nb" } });
    await expect(injected.virtualHubsList(SUB_PARAMS)).rejects.toThrow("Invalid CRLF sequence in header value");
    expect(calls).toHaveLength(0);
  });

  test("forwards caller aborts to the in-flight request", async () => {
    const controller = new AbortController();
    controller.abort();
    const { fetch } = mockFetch(() => json(HUBS));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.virtualHubsList(SUB_PARAMS, { signal: controller.signal })).rejects.toThrow("Request aborted");

    const live = new AbortController();
    const hanging: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        setTimeout(() => live.abort(), 1);
      });
    const hangingClient = new OrchidClient({ fetch: hanging, maxRetries: 0 });
    await expect(hangingClient.virtualHubsList(SUB_PARAMS, { signal: live.signal })).rejects.toThrow("aborted");
  });

  test("async access token providers are resolved per request", async () => {
    const { fetch, calls } = mockFetch(() => json(HUBS));
    let issued = 0;
    const client = new OrchidClient({
      fetch,
      accessToken: async () => {
        issued += 1;
        return `token-${issued}`;
      },
    });
    await client.virtualHubsList(SUB_PARAMS);
    await client.virtualHubsList(SUB_PARAMS);
    expect(calls.map((call) => call.headers.get("Authorization"))).toEqual(["Bearer token-1", "Bearer token-2"]);
  });
});

describe("MCP server", () => {
  test("exposes one strict tool per OpenAPI operation", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys)).toEqual(new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)));
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list tool handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(HUBS));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "virtual_hubs_list");
    if (!tool) {
      throw new Error("virtual_hubs_list tool missing");
    }
    const result = await tool.handler({ subscriptionId: SUB_ID });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(HUBS));
    expect(calls[0]?.url.pathname).toBe(SUB_HUBS_PATH);
  });

  test("get tool validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ code: "NotFound", message: "missing" }, 404));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("vpn_sites_get", {
      subscriptionId: SUB_ID,
      resourceGroupName: RG,
      vpnSiteName: "",
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("vpn_sites_get", SITE_PARAMS);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("create and delete handlers round-trip through the SDK", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "DELETE" ? new Response(null, { status: 204 }) : json(GATEWAY)
    );
    const server = createMcpServer(new OrchidClient({ fetch }));
    const created = await server.callTool("vpn_gateways_create_or_update", {
      ...GATEWAY_PARAMS,
      body: { location: "West US", properties: { virtualHub: { id: HUB_PATH } } },
    });
    expect(created.isError).toBeUndefined();
    expect(JSON.parse(created.content[0]?.text ?? "{}").name).toBe(GATEWAY_NAME);
    const deleted = await server.callTool("vpn_gateways_delete", GATEWAY_PARAMS);
    expect(deleted.isError).toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["PUT", "DELETE"]);
  });

  test("configuration download handler reaches its endpoint", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("vpn_sites_configuration_download", {
      ...WAN_PARAMS,
      body: { outputBlobSasUrl: "https://example.test/blob", vpnSites: [{ id: SITE_PATH }] },
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.url.pathname).toBe(WAN_CONFIG_PATH);
    expect(calls[0]?.method).toBe("POST");
  });

  test("unknown tools return an error result and listTools enumerates every endpoint", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
