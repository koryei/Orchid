import { describe, expect, test } from "bun:test";
import { AzureClient, SDK_ENDPOINTS, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpTools, toolName, type McpTool } from "../src/mcp";

const SUB = "sub-1";
const RG = "rg1";
const GATEWAY_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworkGateways/{virtualNetworkGatewayName}";

const PLACEHOLDER_VALUES: Readonly<Record<string, string>> = {
  subscriptionId: SUB,
  resourceGroupName: RG,
  virtualNetworkGatewayConnectionName: "conn",
  localNetworkGatewayName: "lgw",
  virtualNetworkGatewayName: "gw",
};

/** Optional query parameters of the operations that take any. */
const QUERY_VALUES: readonly { readonly suffix: string; readonly key: string; readonly value: string }[] = [
  { suffix: "/getAdvertisedRoutes", key: "peer", value: "10.0.0.1" },
  { suffix: "/getBgpPeerStatus", key: "peer", value: "10.0.0.1" },
  { suffix: "/virtualNetworkGatewayName}/reset", key: "gatewayVip", value: "10.0.0.1" },
];

/** Candidate bodies, tried in order until one satisfies a tool schema. */
const BODY_CANDIDATES: readonly Record<string, unknown>[] = [
  {},
  { value: "key" },
  { keyLength: 128 },
  {
    saLifeTimeSeconds: 60,
    saDataSizeKilobytes: 1024,
    ipsecEncryption: "AES256",
    ipsecIntegrity: "SHA256",
    ikeEncryption: "AES256",
    ikeIntegrity: "SHA256",
    dhGroup: "DHGroup14",
    pfsGroup: "PFS14",
  },
];

/** A flat input holding the path placeholders and optional query values. */
function scopeInput(path: string): Record<string, string> {
  const values: Record<string, string> = {};
  for (const match of path.matchAll(/\{([^}]+)\}/g)) {
    const name = match[1] ?? "";
    values[name] = PLACEHOLDER_VALUES[name] ?? "value";
  }
  for (const query of QUERY_VALUES) {
    if (path.endsWith(query.suffix)) {
      values[query.key] = query.value;
    }
  }
  return values;
}

/** First input accepted by a tool schema, or undefined when none is. */
function validInput(tool: McpTool): Record<string, unknown> | undefined {
  const scope = scopeInput(tool.path);
  if (tool.inputSchema.safeParse(scope).success) {
    return scope;
  }
  for (const body of BODY_CANDIDATES) {
    const candidate = { ...scope, body };
    if (tool.inputSchema.safeParse(candidate).success) {
      return candidate;
    }
  }
  return undefined;
}

function okFetch(): FetchLike {
  return async () =>
    new Response(JSON.stringify({ value: [] }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
}

describe("SDK and MCP parity", () => {
  test("both surfaces expose the same 32 method/path pairs", () => {
    const sdkKeys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`).sort();
    const mcpKeys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`).sort();
    expect(sdkKeys).toHaveLength(32);
    expect(mcpKeys).toEqual(sdkKeys);
  });

  test("tool names are unique and derived from the operation ids", () => {
    const names = MCP_TOOLS.map((tool) => tool.name);
    expect(new Set(names).size).toBe(32);
    for (const tool of MCP_TOOLS) {
      expect(tool.name).toBe(toolName(tool.operationId));
    }
  });

  test("every tool rejects an empty input without touching the network", async () => {
    const tools = createMcpTools(new AzureClient({ fetch: okFetch(), subscriptionId: SUB }));
    for (const tool of tools) {
      const result = await tool.handler({});
      expect(result.isError).toBe(true);
    }
  });

  test("the gateway reset tool exposes gatewayVip as an optional query field", () => {
    const tool = MCP_TOOLS.find((entry) => entry.operationId === "VirtualNetworkGateways_Reset");
    if (!tool) {
      throw new Error("reset tool missing");
    }
    const base = { resourceGroupName: RG, virtualNetworkGatewayName: "gw" };
    expect(tool.inputSchema.safeParse(base).success).toBe(true);
    expect(tool.inputSchema.safeParse({ ...base, gatewayVip: "10.0.0.1" }).success).toBe(true);
    expect(tool.inputSchema.safeParse({ ...base, gatewayVip: 1 }).success).toBe(false);
    expect(tool.path).toBe(`${GATEWAY_TEMPLATE}/reset`);
  });
});

describe("tool round trip", () => {
  const tools = createMcpTools(new AzureClient({ fetch: okFetch(), subscriptionId: SUB }));
  for (const tool of tools) {
    test(tool.operationId, async () => {
      const input = validInput(tool);
      expect(input).toBeDefined();
      const result = await tool.handler(input);
      expect(result.isError).toBeUndefined();
      expect(result.content[0]?.text.length).toBeGreaterThan(0);
    });
  }
});
