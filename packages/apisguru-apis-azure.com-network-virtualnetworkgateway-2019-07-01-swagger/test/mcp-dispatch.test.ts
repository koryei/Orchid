import { describe, expect, test } from "bun:test";
import { OrchidClient, SDK_ENDPOINTS, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

const SUB = "00000000-0000-0000-0000-000000000000";

const VALUES: Record<string, string> = {
  subscriptionId: SUB,
  resourceGroupName: "rg1",
  virtualNetworkGatewayConnectionName: "connS2S",
  virtualNetworkGatewayName: "vpngw",
  localNetworkGatewayName: "lgw",
};

/** Minimal valid JSON body per operation id. */
const BODIES: Record<string, unknown> = {
  VirtualNetworkGatewayConnections_UpdateTags: { tags: { env: "test" } },
  VirtualNetworkGatewayConnections_CreateOrUpdate: {
    properties: { virtualNetworkGateway1: { id: "/gateways/a" }, connectionType: "IPsec" },
  },
  VirtualNetworkGatewayConnections_SetSharedKey: { value: "AzureAbc123" },
  VirtualNetworkGatewayConnections_ResetSharedKey: { keyLength: 128 },
  VirtualNetworkGatewayConnections_StopPacketCapture: { sasUrl: "https://example.test/blob" },
  VirtualNetworkGateways_VpnDeviceConfigurationScript: { vendor: "Cisco", deviceFamily: "ISR", firmwareVersion: "1" },
  LocalNetworkGateways_UpdateTags: { tags: { env: "test" } },
  LocalNetworkGateways_CreateOrUpdate: { properties: { gatewayIpAddress: "11.12.13.14" } },
  VirtualNetworkGateways_UpdateTags: { tags: { env: "test" } },
  VirtualNetworkGateways_CreateOrUpdate: { properties: { vpnType: "RouteBased" } },
  VirtualNetworkGateways_Generatevpnclientpackage: { processorArchitecture: "Amd64" },
  VirtualNetworkGateways_GenerateVpnProfile: { processorArchitecture: "X86" },
  VirtualNetworkGateways_SetVpnclientIpsecParameters: {
    saLifeTimeSeconds: 7200,
    saDataSizeKilobytes: 102400,
    ipsecEncryption: "AES256",
    ipsecIntegrity: "SHA256",
    ikeEncryption: "AES256",
    ikeIntegrity: "SHA256",
    dhGroup: "DHGroup14",
    pfsGroup: "PFS14",
  },
  VirtualNetworkGateways_StopPacketCapture: { sasUrl: "https://example.test/blob" },
};

/** Non-body fields per operation id. */
const EXTRAS: Record<string, Record<string, string>> = {
  VirtualNetworkGateways_GetAdvertisedRoutes: { peer: "10.0.0.1" },
  VirtualNetworkGateways_GetBgpPeerStatus: { peer: "10.0.0.1" },
  VirtualNetworkGateways_Reset: { gatewayVip: "1.2.3.4" },
};

/** A complete, schema-valid tool input for one endpoint. */
function inputFor(path: string, operationId: string): Record<string, unknown> {
  const input: Record<string, unknown> = {};
  for (const match of path.matchAll(/\{(\w+)\}/g)) {
    const name = match[1] ?? "";
    input[name] = VALUES[name] ?? name;
  }
  const body = BODIES[operationId];
  if (body !== undefined) input["body"] = body;
  return { ...input, ...(EXTRAS[operationId] ?? {}) };
}

function recordingFetch(calls: { method: string; path: string; query: string }[]): FetchLike {
  return async (input, init) => {
    const url = new URL(String(input));
    calls.push({ method: init?.method ?? "GET", path: url.pathname, query: url.search });
    return new Response(JSON.stringify({ value: [] }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  };
}

describe("MCP dispatch over the whole table", () => {
  test("every tool accepts valid input and reaches its endpoint", async () => {
    const calls: { method: string; path: string; query: string }[] = [];
    const server = createMcpServer(new OrchidClient({ fetch: recordingFetch(calls), subscriptionId: SUB }));
    for (const tool of MCP_TOOLS) {
      const result = await server.callTool(tool.name, inputFor(tool.path, tool.operationId));
      expect(result.isError).toBeUndefined();
      expect(result.content[0]?.type).toBe("text");
    }
    expect(calls).toHaveLength(SDK_ENDPOINTS.length);
    MCP_TOOLS.forEach((tool, index) => {
      expect(calls[index]?.method).toBe(tool.method);
      expect(calls[index]?.query).toContain("api-version=2019-07-01");
    });
  });

  test("unknown tool names are reported, not thrown", async () => {
    const tools = createMcpTools(new OrchidClient({ fetch: recordingFetch([]), subscriptionId: SUB }));
    const server = createMcpServer(new OrchidClient({ fetch: recordingFetch([]), subscriptionId: SUB }));
    const result = await server.callTool("nope", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(tools.length);
  });

  test("every tool reports an HTTP error as an error result", async () => {
    const failing: FetchLike = async () => new Response(JSON.stringify({ error: { code: "Forbidden" } }), { status: 403 });
    const tools = createMcpTools(new OrchidClient({ fetch: failing, maxRetries: 0, subscriptionId: SUB }));
    for (const tool of tools) {
      const result = await tool.handler(inputFor(tool.path, tool.operationId));
      expect(result.isError).toBe(true);
      expect(result.content[0]?.text.startsWith("403:")).toBe(true);
    }
  });

  test("every tool rejects polluted input before dispatching", async () => {
    const calls: { method: string; path: string; query: string }[] = [];
    const tools = createMcpTools(new OrchidClient({ fetch: recordingFetch(calls), subscriptionId: SUB }));
    for (const tool of tools) {
      const polluted = JSON.parse('{"__proto__":{"admin":true}}') as Record<string, unknown>;
      const result = await tool.handler({ ...inputFor(tool.path, tool.operationId), ...polluted });
      expect(result.isError).toBe(true);
    }
    expect(calls).toHaveLength(0);
  });
});
