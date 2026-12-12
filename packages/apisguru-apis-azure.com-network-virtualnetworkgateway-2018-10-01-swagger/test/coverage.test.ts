import { describe, expect, test } from "bun:test";
import { OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer } from "../src/mcp";

const SUB_ID = "subid";
const RG = "rg1";
const CONN = "connS2S";
const GW = "vpngw";
const LGW = "localgw";
const NET = `/subscriptions/${SUB_ID}/resourceGroups/${RG}/providers/Microsoft.Network`;

interface Recorded {
  readonly url: URL;
  readonly method: string;
  readonly headers: Headers;
  readonly body: string | undefined;
}

/** Fetch stub that records every request and answers with `body`. */
function mockFetch(body: unknown = { name: GW }, status = 200): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    calls.push({
      url: new URL(input instanceof Request ? input.url : String(input)),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
  };
  return { fetch: fetchImpl, calls };
}

describe("request options and defaults", () => {
  test("a per-call apiVersion overrides the client default", async () => {
    const { fetch, calls } = mockFetch();
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, apiVersion: "2019-01-01" });
    await client.listConnections({ resourceGroupName: RG }, { apiVersion: "2020-02-02" });
    expect(calls[0]?.url.searchParams.get("api-version")).toBe("2020-02-02");
  });

  test("the client apiVersion default is used when the call supplies none", async () => {
    const { fetch, calls } = mockFetch();
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, apiVersion: "2019-06-01" });
    await client.listVirtualNetworkGateways({ resourceGroupName: RG });
    expect(calls[0]?.url.searchParams.get("api-version")).toBe("2019-06-01");
  });

  test("path parameters fall back to the client subscription id", async () => {
    const { fetch, calls } = mockFetch();
    const client = createClient({ fetch, subscriptionId: SUB_ID });
    await client.getVirtualNetworkGateway({ resourceGroupName: RG, virtualNetworkGatewayName: GW });
    expect(calls[0]?.url.pathname).toBe(`${NET}/virtualNetworkGateways/${GW}`);
  });

  test("optional peer and gateway vip query parameters are omitted when not supplied", async () => {
    const { fetch, calls } = mockFetch();
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const params = { resourceGroupName: RG, virtualNetworkGatewayName: GW };
    await client.getBgpPeerStatus(params);
    await client.resetVirtualNetworkGateway(params);
    expect(calls[0]?.url.searchParams.has("peer")).toBe(false);
    expect(calls[1]?.url.searchParams.has("gatewayVip")).toBe(false);
  });

  test("custom headers are merged into every request alongside Accept", async () => {
    const { fetch, calls } = mockFetch();
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, headers: { "X-Trace": "trace-1" } });
    await client.listLocalNetworkGateways({ resourceGroupName: RG });
    expect(calls[0]?.headers.get("X-Trace")).toBe("trace-1");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Content-Type")).toBeNull();
  });
});

describe("MCP tool table", () => {
  test("every SDK endpoint is exposed by exactly one tool with the same operation id", () => {
    for (const endpoint of SDK_ENDPOINTS) {
      const matches = MCP_TOOLS.filter(
        (tool) => tool.method === endpoint.method && tool.path === endpoint.path
      );
      expect(matches).toHaveLength(1);
      expect(matches[0]?.operationId).toBe(endpoint.operationId);
    }
  });

  test("the advertised routes tool requires a peer while the bgp status tool does not", () => {
    const advertised = MCP_TOOLS.find((tool) => tool.name === "virtual_network_gateways_get_advertised_routes");
    const bgp = MCP_TOOLS.find((tool) => tool.name === "virtual_network_gateways_get_bgp_peer_status");
    if (!advertised || !bgp) {
      throw new Error("diagnostic tools missing");
    }
    const base = { subscriptionId: SUB_ID, resourceGroupName: RG, virtualNetworkGatewayName: GW };
    expect(advertised.inputSchema.safeParse(base).success).toBe(false);
    expect(advertised.inputSchema.safeParse({ ...base, peer: "10.0.0.1" }).success).toBe(true);
    expect(bgp.inputSchema.safeParse(base).success).toBe(true);
  });

  test("local network gateway tools dispatch to the localNetworkGateways paths", async () => {
    const { fetch, calls } = mockFetch({ properties: { gatewayIpAddress: "x.x.x.x" } });
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const base = { subscriptionId: SUB_ID, resourceGroupName: RG, localNetworkGatewayName: LGW };
    await server.callTool("local_network_gateways_list", { subscriptionId: SUB_ID, resourceGroupName: RG });
    await server.callTool("local_network_gateways_get", base);
    await server.callTool("local_network_gateways_create_or_update", {
      ...base,
      parameters: { properties: { gatewayIpAddress: "x.x.x.x" } },
    });
    await server.callTool("local_network_gateways_update_tags", { ...base, parameters: { tags: { a: "b" } } });
    await server.callTool("local_network_gateways_delete", base);
    expect(calls.map((call) => `${call.method} ${call.url.pathname}`)).toEqual([
      `GET ${NET}/localNetworkGateways`,
      `GET ${NET}/localNetworkGateways/${LGW}`,
      `PUT ${NET}/localNetworkGateways/${LGW}`,
      `PATCH ${NET}/localNetworkGateways/${LGW}`,
      `DELETE ${NET}/localNetworkGateways/${LGW}`,
    ]);
  });

  test("gateway connection tools use the gateway path and forward the vip on reset", async () => {
    const { fetch, calls } = mockFetch();
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const base = { subscriptionId: SUB_ID, resourceGroupName: RG, virtualNetworkGatewayName: GW };
    await server.callTool("virtual_network_gateways_list_connections", base);
    await server.callTool("virtual_network_gateways_reset", { ...base, gatewayVip: "10.1.1.1" });
    await server.callTool("virtual_network_gateways_reset_vpn_client_shared_key", base);
    expect(calls.map((call) => call.url.pathname)).toEqual([
      `${NET}/virtualNetworkGateways/${GW}/connections`,
      `${NET}/virtualNetworkGateways/${GW}/reset`,
      `${NET}/virtualNetworkGateways/${GW}/resetvpnclientsharedkey`,
    ]);
    expect(calls[1]?.url.searchParams.get("gatewayVip")).toBe("10.1.1.1");
  });

  test("connection shared key tools reject an over-long key and accept a valid one", async () => {
    const { fetch } = mockFetch({ value: "AzureAbc123" });
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const base = { subscriptionId: SUB_ID, resourceGroupName: RG, virtualNetworkGatewayConnectionName: CONN };
    const tooLong = await server.callTool("virtual_network_gateway_connections_set_shared_key", {
      ...base,
      connectionSharedKey: { value: "k".repeat(2048) },
    });
    expect(tooLong.isError).toBe(true);
    const accepted = await server.callTool("virtual_network_gateway_connections_set_shared_key", {
      ...base,
      connectionSharedKey: { value: "AzureAbc123" },
    });
    expect(accepted.isError).toBeUndefined();
  });
});
