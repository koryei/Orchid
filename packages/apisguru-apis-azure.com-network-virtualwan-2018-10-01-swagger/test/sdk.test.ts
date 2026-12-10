import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type ListVpnSitesResult,
  type P2SVpnGateway,
  type VirtualHub,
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

const SUB = "/subscriptions/subid";
const RG = `${SUB}/resourceGroups/rg1`;
const NET = `${RG}/providers/Microsoft.Network`;

const VPN_SITE: ListVpnSitesResult = {
  value: [
    {
      id: `${NET}/vpnSites/vpnSite1`,
      location: "West US",
      name: "vpnSite1",
      properties: { ipAddress: "10.0.0.0", provisioningState: "Succeeded" },
      type: "Microsoft.Network/vpnSites",
    },
  ],
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    const unique = new Set(keys);
    expect(unique.size).toBe(keys.length);
    expect(keys.length).toBe(43);
    expect(unique).toContain("GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/vpnSites");
    expect(unique).toContain(
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/p2svpnGateways/{gatewayName}/generatevpnprofile"
    );
    expect(unique).toContain(
      "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualWans/{VirtualWANName}"
    );
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("vpnSitesList hits the subscription-scoped path with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json(VPN_SITE));
    const client = new OrchidClient({ fetch });
    const result = await client.vpnSitesList({ subscriptionId: "subid" });
    expect(result).toEqual(VPN_SITE);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(`${SUB}/providers/Microsoft.Network/vpnSites`);
    expect(url.searchParams.get("api-version")).toBe("2018-10-01");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("p2sVpnGatewaysGet interpolates and encodes every path segment", async () => {
    const gateway: P2SVpnGateway = {
      id: `${NET}/p2svpnGateways/p2s gateway1`,
      location: "West US",
      name: "p2sVpnGateway1",
      properties: { vpnGatewayScaleUnit: 1 },
    };
    const { fetch, calls } = mockFetch(() => json(gateway));
    const client = createClient({ fetch });
    const result = await client.p2sVpnGatewaysGet({
      subscriptionId: "sub id",
      resourceGroupName: "rg 1",
      gatewayName: "p2s/vpn",
    });
    expect(result).toEqual(gateway);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/sub%20id/resourceGroups/rg%201/providers/Microsoft.Network/p2svpnGateways/p2s%2Fvpn"
    );
    expect(calls[0]?.method).toBe("GET");
  });

  test("virtualHubsCreateOrUpdate issues PUT with a JSON body and bearer token", async () => {
    const hub: VirtualHub = {
      id: `${NET}/virtualHubs/virtualHub2`,
      location: "West US",
      properties: { addressPrefix: "10.168.0.0/24" },
    };
    const { fetch, calls } = mockFetch(() => json(hub, 201));
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    const result = await client.virtualHubsCreateOrUpdate(
      { subscriptionId: "subid", resourceGroupName: "rg1", virtualHubName: "virtualHub2" },
      { location: "West US", properties: { addressPrefix: "10.168.0.0/24" } }
    );
    expect(result).toEqual(hub);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      location: "West US",
      properties: { addressPrefix: "10.168.0.0/24" },
    });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${NET}/virtualHubs/virtualHub2`);
  });

  test("vpnConnectionsDelete issues DELETE and tolerates an empty 202 body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 202 }));
    const client = new OrchidClient({ fetch });
    const result = await client.vpnConnectionsDelete({
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      gatewayName: "gateway1",
      connectionName: "vpnConnection1",
    });
    expect(result).toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `${NET}/vpnGateways/gateway1/vpnConnections/vpnConnection1`
    );
  });

  test("virtualWansUpdateTags issues PATCH on the VirtualWANName path", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "wan1", tags: { key1: "value1" } }));
    const client = new OrchidClient({ fetch });
    const result = await client.virtualWansUpdateTags(
      { subscriptionId: "subid", resourceGroupName: "rg1", VirtualWANName: "wan1" },
      { tags: { key1: "value1" } }
    );
    expect(result).toEqual({ name: "wan1", tags: { key1: "value1" } });
    expect(calls[0]?.method).toBe("PATCH");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${NET}/virtualWans/wan1`);
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(VPN_SITE)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.vpnSitesList({ subscriptionId: "subid" })).resolves.toEqual(VPN_SITE);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "503", message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.virtualHubsList({ subscriptionId: "subid" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "503", message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 4xx errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "BadRequest", message: "nope" }, 400));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.vpnGatewaysList({ subscriptionId: "subid" })).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.vpnSitesList({ subscriptionId: "subid" })).rejects.toThrow("Malformed JSON response");
  });

  test("rejects missing path parameters and unsupported protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl(`${SUB}/virtualHubs`)).toThrow("Unsupported protocol");
    expect(() => client.vpnSitesGet({ subscriptionId: "", resourceGroupName: "rg1", vpnSiteName: "s" })).toThrow(
      "Missing required path parameter"
    );
    expect(() =>
      client.vpnSitesGet({ subscriptionId: "s", resourceGroupName: "rg1", vpnSiteName: "" })
    ).toThrow("Missing required path parameter");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Test": "value\r\nInjected: 1" } });
    await expect(client.vpnSitesList({ subscriptionId: "subid" })).rejects.toThrow("CRLF");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.vpnSitesList({ subscriptionId: "subid" }, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(43);
    expect(new Set(keys).size).toBe(43);
    expect(keys).toContain("GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/p2svpnGateways");
    expect(keys).toContain(
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/vpnGateways/{gatewayName}/vpnConnections/{connectionName}"
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.description.length).toBeGreaterThan(0);
      expect(tool.operationId.length).toBeGreaterThan(0);
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("vpn_sites_list handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(VPN_SITE));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "vpn_sites_list");
    if (!tool) {
      throw new Error("vpn_sites_list tool missing");
    }
    const result = await tool.handler({ subscriptionId: "subid" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(VPN_SITE));
  });

  test("virtual_hubs_get validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ code: "Unauthorized", message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("virtual_hubs_get", { subscriptionId: "s" });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("virtual_hubs_get", {
      subscriptionId: "s",
      resourceGroupName: "rg1",
      virtualHubName: "hub1",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("supported_security_providers returns serialized data and unknown tools error", async () => {
    const payload = { supportedProviders: [{ name: "Zscaler", type: "External", url: "" }] };
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json(payload)).fetch }));
    const ok = await server.callTool("supported_security_providers", {
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      virtualWANName: "wan1",
    });
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe(JSON.stringify(payload));
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(43);
  });

  test("vpn_connections_delete handler deletes and serializes the empty result", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "vpn_connections_delete");
    if (!tool) {
      throw new Error("vpn_connections_delete tool missing");
    }
    const result = await tool.handler({
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      gatewayName: "gateway1",
      connectionName: "vpnConnection1",
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("p2s_vpn_gateways_generate_vpn_profile posts the body and returns the profile URL", async () => {
    const payload = { profileUrl: "https://example.test/profile" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "p2s_vpn_gateways_generate_vpn_profile");
    if (!tool) {
      throw new Error("p2s_vpn_gateways_generate_vpn_profile tool missing");
    }
    const result = await tool.handler({
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      gatewayName: "p2sVpnGateway1",
      body: { authenticationMethod: "EAPTLS" },
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(payload));
    expect(calls[0]?.method).toBe("POST");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ authenticationMethod: "EAPTLS" });
  });

  test("vpn_sites_update_tags rejects a malformed body", async () => {
    const { fetch } = mockFetch(() => json({}));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "vpn_sites_update_tags");
    if (!tool) {
      throw new Error("vpn_sites_update_tags tool missing");
    }
    const result = await tool.handler({
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      vpnSiteName: "vpnSite1",
      body: { tags: 5 },
    });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("Invalid input");
  });
});
