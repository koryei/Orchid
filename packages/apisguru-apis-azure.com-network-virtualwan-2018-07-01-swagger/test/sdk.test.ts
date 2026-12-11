import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, methodName, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";
import {
  GATEWAY,
  GATEWAY_LIST,
  GATEWAY_PARAMS,
  GATEWAY_PATH,
  GROUP_PARAMS,
  GROUP_PATH,
  HUB,
  HUB_CONNECTION,
  HUB_CONNECTION_LIST,
  HUB_CONNECTION_PARAMS,
  HUB_CONNECTION_PATH,
  HUB_LIST,
  HUB_PARAMS,
  HUB_PATH,
  SITE,
  SITE_LIST,
  SITE_PARAMS,
  SITE_PATH,
  SUBSCRIPTION_PARAMS,
  SUBSCRIPTION_PATH,
  SUBSCRIPTION_TEMPLATE,
  VPN_CONNECTION,
  VPN_CONNECTION_LIST,
  VPN_CONNECTION_PARAMS,
  VPN_CONNECTION_PATH,
  WAN,
  WAN_LIST,
  WAN_PARAMS,
  WAN_PATH,
} from "./fixtures";

interface Recorded {
  url: URL;
  method: string;
  headers: Headers;
  body: string | null;
}

type Handler = (url: URL, init: RequestInit | undefined, call: number) => Response;

function mockFetch(handler: Handler): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    const body = typeof init?.body === "string" ? init.body : null;
    calls.push({ url, method: init?.method ?? "GET", headers, body });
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
  test("covers all 31 OpenAPI operations with unique operationIds", () => {
    expect(SDK_ENDPOINTS).toHaveLength(31);
    expect(SDK_ENDPOINTS[0]).toEqual({
      method: "GET",
      path: `${SUBSCRIPTION_TEMPLATE}/virtualHubs`,
      operationId: "VirtualHubs_List",
    });
    expect(SDK_ENDPOINTS[4]?.path).toBe(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualHubs"
    );
    expect(SDK_ENDPOINTS.at(-1)?.operationId).toBe("VpnSites_CreateOrUpdate");
    const ids = new Set(SDK_ENDPOINTS.map((entry) => entry.operationId));
    expect(ids.size).toBe(SDK_ENDPOINTS.length);
    const keys = new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    expect(keys.size).toBe(SDK_ENDPOINTS.length);
  });

  test("derives method names from operationIds", () => {
    expect(methodName("VirtualHubs_List")).toBe("virtualHubsList");
    expect(methodName("VirtualWANs_CreateOrUpdate")).toBe("virtualWansCreateOrUpdate");
    expect(methodName("VpnSitesConfiguration_Download")).toBe("vpnSitesConfigurationDownload");
  });
});

describe("OrchidClient", () => {
  test("subscription-scoped list sends api-version and bearer auth", async () => {
    const { fetch, calls } = mockFetch(() => json(HUB_LIST));
    const client = new OrchidClient({ fetch, accessToken: "token-123" });
    const result = await client.virtualHubsList(SUBSCRIPTION_PARAMS);
    expect(result).toEqual(HUB_LIST);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url.origin).toBe("https://management.azure.com");
    expect(calls[0]?.url.pathname).toBe(`${SUBSCRIPTION_PATH}/virtualHubs`);
    expect(calls[0]?.url.searchParams.get("api-version")).toBe("2018-07-01");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
  });

  test("virtualHubsGet interpolates path parameters and resolves lazily", async () => {
    const { fetch, calls } = mockFetch(() => json(HUB));
    let refreshes = 0;
    const client = createClient({
      fetch,
      accessToken: async () => {
        refreshes += 1;
        return `token-${refreshes}`;
      },
    });
    const result = await client.virtualHubsGet(HUB_PARAMS);
    expect(result).toEqual(HUB);
    expect(calls[0]?.url.pathname).toBe(HUB_PATH);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(refreshes).toBe(1);
  });

  test("path parameters are encoded and cannot traverse", async () => {
    const { fetch, calls } = mockFetch(() => json(SITE));
    const client = new OrchidClient({ fetch });
    await client.vpnSitesGet({ ...SITE_PARAMS, vpnSiteName: "site one" });
    expect(calls[0]?.url.pathname).toBe(`${GROUP_PATH}/vpnSites/site%20one`);
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}/x", { subscriptionId: "../other" })).toThrow(
      "Unsafe path parameter"
    );
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}/x")).toThrow("Missing required path parameter");
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/x")).toThrow("Unsupported protocol");
  });

  test("virtualHubsCreateOrUpdate PUTs JSON with content type", async () => {
    const { fetch, calls } = mockFetch(() => json(HUB, 201));
    const client = new OrchidClient({ fetch });
    const result = await client.virtualHubsCreateOrUpdate(HUB_PARAMS, HUB);
    expect(result).toEqual(HUB);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(HUB);
  });

  test("nested list routes hit their own paths", async () => {
    const { fetch, calls } = mockFetch((url) => {
      if (url.pathname.endsWith("/hubVirtualNetworkConnections")) return json(HUB_CONNECTION_LIST);
      if (url.pathname.endsWith("/vpnConnections")) return json(VPN_CONNECTION_LIST);
      return json(GATEWAY_LIST);
    });
    const client = new OrchidClient({ fetch });
    const connections = await client.hubVirtualNetworkConnectionsList(HUB_PARAMS);
    const vpnConnections = await client.vpnConnectionsListByVpnGateway(GATEWAY_PARAMS);
    const gateways = await client.vpnGatewaysListByResourceGroup(GROUP_PARAMS);
    expect(connections).toEqual(HUB_CONNECTION_LIST);
    expect(vpnConnections).toEqual(VPN_CONNECTION_LIST);
    expect(gateways).toEqual(GATEWAY_LIST);
    expect(calls[0]?.url.pathname).toBe(`${HUB_PATH}/hubVirtualNetworkConnections`);
    expect(calls[1]?.url.pathname).toBe(`${GATEWAY_PATH}/vpnConnections`);
    expect(calls[2]?.url.pathname).toBe(`${GROUP_PATH}/vpnGateways`);
  });

  test("hubVirtualNetworkConnectionsGet returns the connection", async () => {
    const { fetch, calls } = mockFetch(() => json(HUB_CONNECTION));
    const client = new OrchidClient({ fetch });
    const result = await client.hubVirtualNetworkConnectionsGet(HUB_CONNECTION_PARAMS);
    expect(result.properties?.allowHubToRemoteVnetTransit).toBe(true);
    expect(calls[0]?.url.pathname).toBe(HUB_CONNECTION_PATH);
  });

  test("vpnSitesConfigurationDownload POSTs the request body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 202 }));
    const client = new OrchidClient({ fetch });
    await client.vpnSitesConfigurationDownload(WAN_PARAMS, {
      outputBlobSasUrl: "https://blob.example.test/sas",
      vpnSites: [{ id: SITE_PATH }],
    });
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url.pathname).toBe(`${GROUP_PATH}/virtualWans/${WAN_PARAMS.virtualWANName}/vpnConfiguration`);
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      outputBlobSasUrl: "https://blob.example.test/sas",
      vpnSites: [{ id: SITE_PATH }],
    });
  });

  test("virtualWansUpdateTags PATCHes tags onto the resource path", async () => {
    const { fetch, calls } = mockFetch(() => json(WAN));
    const client = new OrchidClient({ fetch });
    await client.virtualWansUpdateTags(WAN_PARAMS, { tags: { env: "test" } });
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.url.pathname).toBe(WAN_PATH);
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ tags: { env: "test" } });
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ code: "TooManyRequests" }, 429, { "Retry-After": "0" }) : json(SITE)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.vpnSitesGet(SITE_PARAMS)).resolves.toEqual(SITE);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "ServiceUnavailable" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.vpnGatewaysGet(GATEWAY_PARAMS).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "ServiceUnavailable" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 404 client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "NotFound" }, 404));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.virtualHubsDelete(HUB_PARAMS)).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on success and returns undefined for 204", async () => {
    const malformed = new OrchidClient({
      fetch: mockFetch(() => new Response("{not-json", { status: 200 })).fetch,
      maxRetries: 0,
    });
    await expect(malformed.vpnSitesGet(SITE_PARAMS)).rejects.toThrow("Malformed JSON response");
    const empty = new OrchidClient({ fetch: mockFetch(() => new Response(null, { status: 204 })).fetch });
    await expect(empty.vpnGatewaysDelete(GATEWAY_PARAMS)).resolves.toBeUndefined();
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.virtualWansGet(WAN_PARAMS, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects CRLF header injection", async () => {
    const client = new OrchidClient({ headers: { "X-Test": "a\r\nb" } });
    await expect(client.virtualHubsList(SUBSCRIPTION_PARAMS)).rejects.toThrow("Invalid CRLF sequence");
  });

  test("all list routes return their payloads", async () => {
    const { fetch } = mockFetch((url) => {
      if (url.pathname.endsWith("/virtualWans")) return json(WAN_LIST);
      if (url.pathname.endsWith("/vpnSites")) return json(SITE_LIST);
      if (url.pathname.endsWith("/vpnGateways")) return json(GATEWAY_LIST);
      return json(HUB_LIST);
    });
    const client = new OrchidClient({ fetch });
    expect(await client.virtualHubsListByResourceGroup(GROUP_PARAMS)).toEqual(HUB_LIST);
    expect(await client.virtualWansList(SUBSCRIPTION_PARAMS)).toEqual(WAN_LIST);
    expect(await client.vpnSitesList(SUBSCRIPTION_PARAMS)).toEqual(SITE_LIST);
    expect(await client.vpnGatewaysList(SUBSCRIPTION_PARAMS)).toEqual(GATEWAY_LIST);
    expect(await client.virtualWansListByResourceGroup(GROUP_PARAMS)).toEqual(WAN_LIST);
    expect(await client.vpnSitesListByResourceGroup(GROUP_PARAMS)).toEqual(SITE_LIST);
  });

  test("vpn connection CRUD routes map to their paths", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "DELETE" ? new Response(null, { status: 202 }) : json(VPN_CONNECTION)
    );
    const client = new OrchidClient({ fetch });
    expect(await client.vpnConnectionsGet(VPN_CONNECTION_PARAMS)).toEqual(VPN_CONNECTION);
    expect(await client.vpnConnectionsCreateOrUpdate(VPN_CONNECTION_PARAMS, VPN_CONNECTION)).toEqual(VPN_CONNECTION);
    await client.vpnConnectionsDelete(VPN_CONNECTION_PARAMS);
    expect(calls.map((call) => call.method)).toEqual(["GET", "PUT", "DELETE"]);
    expect(calls.every((call) => call.url.pathname === VPN_CONNECTION_PATH)).toBe(true);
  });

  test("vpn gateway and site CRUD routes map to their paths", async () => {
    const { fetch, calls } = mockFetch((url, init) => {
      if (init?.method === "DELETE") return new Response(null, { status: 202 });
      return url.pathname.includes("vpnSites") ? json(SITE) : json(GATEWAY);
    });
    const client = new OrchidClient({ fetch });
    expect(await client.vpnGatewaysGet(GATEWAY_PARAMS)).toEqual(GATEWAY);
    expect(await client.vpnGatewaysCreateOrUpdate(GATEWAY_PARAMS, GATEWAY)).toEqual(GATEWAY);
    expect(await client.vpnGatewaysUpdateTags(GATEWAY_PARAMS, { tags: { a: "b" } })).toEqual(GATEWAY);
    await client.vpnGatewaysDelete(GATEWAY_PARAMS);
    expect(await client.vpnSitesGet(SITE_PARAMS)).toEqual(SITE);
    expect(await client.vpnSitesCreateOrUpdate(SITE_PARAMS, SITE)).toEqual(SITE);
    expect(await client.vpnSitesUpdateTags(SITE_PARAMS, { tags: { a: "b" } })).toEqual(SITE);
    await client.vpnSitesDelete(SITE_PARAMS);
    expect(calls).toHaveLength(8);
  });

  test("virtual hub and wan CRUD routes map to their paths", async () => {
    const { fetch, calls } = mockFetch((url, init) => {
      if (init?.method === "DELETE") return new Response(null, { status: 202 });
      return url.pathname.includes("virtualWans") ? json(WAN) : json(HUB);
    });
    const client = new OrchidClient({ fetch });
    expect(await client.virtualHubsGet(HUB_PARAMS)).toEqual(HUB);
    expect(await client.virtualHubsUpdateTags(HUB_PARAMS, { tags: { a: "b" } })).toEqual(HUB);
    await client.virtualHubsDelete(HUB_PARAMS);
    expect(await client.virtualWansGet(WAN_PARAMS)).toEqual(WAN);
    expect(await client.virtualWansCreateOrUpdate(WAN_PARAMS, WAN)).toEqual(WAN);
    await client.virtualWansDelete(WAN_PARAMS);
    expect(calls).toHaveLength(6);
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("virtual_hubs_list handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(HUB_LIST));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "virtual_hubs_list");
    if (!tool) {
      throw new Error("virtual_hubs_list tool missing");
    }
    const result = await tool.handler(SUBSCRIPTION_PARAMS);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(HUB_LIST));
  });

  test("virtual_hubs_get validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ code: "NotFound" }, 404));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("virtual_hubs_get", { ...HUB_PARAMS, virtualHubName: "bad name!" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("virtual_hubs_get", HUB_PARAMS);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("vpn_sites_configuration_download forwards the body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 202 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("vpn_sites_configuration_download", {
      ...WAN_PARAMS,
      outputBlobSasUrl: "https://blob.example.test/sas",
      vpnSites: [{ id: SITE_PATH }],
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url.pathname.endsWith(`/virtualWans/${WAN_PARAMS.virtualWANName}/vpnConfiguration`)).toBe(true);
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      outputBlobSasUrl: "https://blob.example.test/sas",
      vpnSites: [{ id: SITE_PATH }],
    });
  });

  test("mutating tool handlers execute and reject empty tag objects", async () => {
    const { fetch, calls } = mockFetch(() => json(HUB));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const rejected = await server.callTool("virtual_hubs_update_tags", { ...HUB_PARAMS, body: { tags: {} } });
    expect(rejected.isError).toBe(true);
    const result = await server.callTool("virtual_hubs_update_tags", { ...HUB_PARAMS, body: { tags: { a: "b" } } });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.url.pathname).toBe(HUB_PATH);
  });

  test("create-or-update tools forward their bodies", async () => {
    const { fetch, calls } = mockFetch((url) => {
      if (url.pathname.includes("vpnSites")) return json(SITE);
      if (url.pathname.includes("vpnGateways")) return json(GATEWAY);
      if (url.pathname.includes("virtualWans")) return json(WAN);
      if (url.pathname.includes("vpnConnections")) return json(VPN_CONNECTION);
      return json(HUB);
    });
    const server = createMcpServer(new OrchidClient({ fetch }));
    const results = [
      await server.callTool("virtual_hubs_create_or_update", { ...HUB_PARAMS, body: HUB }),
      await server.callTool("virtual_wans_create_or_update", { ...WAN_PARAMS, body: WAN }),
      await server.callTool("vpn_gateways_create_or_update", { ...GATEWAY_PARAMS, body: GATEWAY }),
      await server.callTool("vpn_sites_create_or_update", { ...SITE_PARAMS, body: SITE }),
      await server.callTool("vpn_connections_create_or_update", { ...VPN_CONNECTION_PARAMS, body: VPN_CONNECTION }),
    ];
    expect(results.every((result) => result.isError === undefined)).toBe(true);
    expect(calls.map((call) => call.method)).toEqual(["PUT", "PUT", "PUT", "PUT", "PUT"]);
  });

  test("delete and nested list tools accept their path parameters", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.includes("hubVirtualNetworkConnections") || url.pathname.includes("vpnConnections")
        ? json({ value: [] })
        : new Response(null, { status: 202 })
    );
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invocations: readonly [string, unknown][] = [
      ["virtual_hubs_delete", HUB_PARAMS],
      ["hub_virtual_network_connections_list", HUB_PARAMS],
      ["hub_virtual_network_connections_get", HUB_CONNECTION_PARAMS],
      ["virtual_wans_delete", WAN_PARAMS],
      ["vpn_gateways_delete", GATEWAY_PARAMS],
      ["vpn_connections_list_by_vpn_gateway", GATEWAY_PARAMS],
      ["vpn_connections_delete", VPN_CONNECTION_PARAMS],
      ["vpn_sites_delete", SITE_PARAMS],
    ];
    for (const [name, params] of invocations) {
      const result = await server.callTool(name, params);
      expect(result.isError).toBeUndefined();
    }
    expect(calls).toHaveLength(8);
  });

  test("read tools return their payloads", async () => {
    const { fetch } = mockFetch((url) => {
      if (url.pathname.endsWith("/virtualWans")) return json(WAN_LIST);
      if (url.pathname.endsWith("/vpnSites")) return json(SITE_LIST);
      if (url.pathname.endsWith("/vpnGateways")) return json(GATEWAY_LIST);
      if (url.pathname.includes("vpnConnections")) return json(VPN_CONNECTION_LIST);
      if (url.pathname.includes("hubVirtualNetworkConnections")) return json(HUB_CONNECTION_LIST);
      return json(HUB_LIST);
    });
    const server = createMcpServer(new OrchidClient({ fetch }));
    const payloads = [
      await server.callTool("virtual_hubs_list", SUBSCRIPTION_PARAMS),
      await server.callTool("virtual_wans_list", SUBSCRIPTION_PARAMS),
      await server.callTool("vpn_gateways_list", SUBSCRIPTION_PARAMS),
      await server.callTool("vpn_sites_list", SUBSCRIPTION_PARAMS),
      await server.callTool("virtual_hubs_list_by_resource_group", GROUP_PARAMS),
      await server.callTool("virtual_wans_list_by_resource_group", GROUP_PARAMS),
      await server.callTool("vpn_gateways_list_by_resource_group", GROUP_PARAMS),
      await server.callTool("vpn_sites_list_by_resource_group", GROUP_PARAMS),
    ];
    expect(payloads.every((result) => result.isError === undefined)).toBe(true);
  });

  test("unknown tools return an error result and listTools enumerates every endpoint", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(server.name).toBe("apisguru-apis-azure.com-network-virtualwan-2018-07-01-swagger");
  });
});
test("duplicate path parameters with different casing resolve case-insensitively", () => {
  const client = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
  const url = client.buildUrl("/subscriptions/{subscriptionId}/virtualWans/{virtualWANName}", {
    subscriptionId: "sub",
    VirtualWANName: "wan",
  });
  expect(url.pathname).toBe("/subscriptions/sub/virtualWans/wan");
});
