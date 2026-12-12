import { describe, expect, test } from "bun:test";
import { AzureClient, type FetchLike } from "../src/client";
import { createMcpServer } from "../src/mcp";

const SUB = "sub-1";
const RG = "rg1";
const GATEWAY = "gw";

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function okClient(options: { fetch?: FetchLike } = {}): AzureClient {
  return new AzureClient({ fetch: options.fetch ?? (async () => json({})), subscriptionId: SUB });
}

describe("MCP schema generation", () => {
  test("path parameters are required and empty ones are rejected", () => {
    const server = createMcpServer(okClient());
    const tool = server.listTools().find((entry) => entry.name === "virtual_network_gateways_get");
    if (!tool) {
      throw new Error("gateway get tool missing");
    }
    expect(tool.inputSchema.safeParse({ resourceGroupName: RG, virtualNetworkGatewayName: GATEWAY }).success).toBe(true);
    expect(tool.inputSchema.safeParse({ resourceGroupName: RG }).success).toBe(false);
    expect(tool.inputSchema.safeParse({ resourceGroupName: RG, virtualNetworkGatewayName: "" }).success).toBe(false);
  });

  test("body-carrying operations reject an unknown body field", () => {
    const server = createMcpServer(okClient());
    const tool = server.listTools().find((entry) => entry.name === "virtual_network_gateway_connections_set_shared_key");
    if (!tool) {
      throw new Error("set shared key tool missing");
    }
    const base = { resourceGroupName: RG, virtualNetworkGatewayConnectionName: "c1" };
    expect(tool.inputSchema.safeParse({ ...base, body: { value: "k" } }).success).toBe(true);
    expect(tool.inputSchema.safeParse({ ...base, body: { value: "k", extra: 1 } }).success).toBe(false);
  });

  test("every tool schema rejects a non-object input", () => {
    const server = createMcpServer(okClient());
    for (const tool of server.listTools()) {
      expect(tool.inputSchema.safeParse("nope").success).toBe(false);
      expect(tool.inputSchema.safeParse(null).success).toBe(false);
    }
  });

  test("the subscription id falls back to the client default", async () => {
    const urls: string[] = [];
    const fetchImpl: FetchLike = async (input) => {
      urls.push(String(input));
      return json({});
    };
    const server = createMcpServer(okClient({ fetch: fetchImpl }));
    const result = await server.callTool("virtual_network_gateways_get", {
      resourceGroupName: RG,
      virtualNetworkGatewayName: GATEWAY,
    });
    expect(result.isError).toBeUndefined();
    expect(urls[0]).toContain(`/subscriptions/${SUB}/`);
  });

  test("an explicit subscription id overrides the client default", async () => {
    const urls: string[] = [];
    const fetchImpl: FetchLike = async (input) => {
      urls.push(String(input));
      return json({});
    };
    const server = createMcpServer(okClient({ fetch: fetchImpl }));
    await server.callTool("virtual_network_gateways_get", {
      subscriptionId: "sub-2",
      resourceGroupName: RG,
      virtualNetworkGatewayName: GATEWAY,
    });
    expect(urls[0]).toContain("/subscriptions/sub-2/");
  });
});
