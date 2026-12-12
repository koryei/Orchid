import { describe, expect, test } from "bun:test";
import { VirtualNetworkGatewayClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpTools } from "../src/mcp";

const SUB = "11111111-2222-3333-4444-555555555555";
const RG = "rg1";
const GW = "vpngw";
const CONN = "connS2S";

function recordingFetch(): { fetch: FetchLike; urls: URL[] } {
  const urls: URL[] = [];
  const fetchImpl: FetchLike = async (input) => {
    urls.push(new URL(input instanceof Request ? input.url : String(input)));
    return new Response(JSON.stringify({ value: [] }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  };
  return { fetch: fetchImpl, urls };
}

describe("generated MCP surface", () => {
  test("every tool requires all path parameters of its route template", () => {
    for (const tool of MCP_TOOLS) {
      const placeholders = [...tool.path.matchAll(/\{(\w+)\}/g)].map((match) => match[1] ?? "");
      const complete: Record<string, unknown> = {};
      for (const key of placeholders) {
        complete[key] = "x";
      }
      expect(tool.inputSchema.safeParse({ ...complete, unexpected: 1 }).success).toBe(false);
      expect(tool.inputSchema.safeParse({ ...complete, subscriptionId: undefined }).success).toBe(false);
      for (const key of placeholders) {
        const partial: Record<string, unknown> = { ...complete };
        delete partial[key];
        expect(tool.inputSchema.safeParse(partial).success).toBe(false);
      }
    }
  });

  test("optional query parameters are forwarded only when supplied", async () => {
    const { fetch, urls } = recordingFetch();
    const tools = createMcpTools(new VirtualNetworkGatewayClient({ fetch }));
    const reset = tools.find((entry) => entry.name === "gateways_reset");
    const bgp = tools.find((entry) => entry.name === "gateways_get_bgp_peer_status");
    if (!reset || !bgp) {
      throw new Error("optional query tools missing");
    }
    const base = { subscriptionId: SUB, resourceGroupName: RG, virtualNetworkGatewayName: GW };
    await reset.handler({ ...base, gatewayVip: "10.0.0.9" });
    await reset.handler(base);
    await bgp.handler({ ...base, peer: "10.0.0.1" });
    await bgp.handler(base);
    expect(urls[0]?.searchParams.get("gatewayVip")).toBe("10.0.0.9");
    expect(urls[1]?.searchParams.get("gatewayVip")).toBeNull();
    expect(urls[2]?.searchParams.get("peer")).toBe("10.0.0.1");
    expect(urls[3]?.searchParams.get("peer")).toBeNull();
    expect(urls.every((url) => url.searchParams.get("api-version") === "2018-08-01")).toBe(true);
  });

  test("the tags tool forwards the tags object as the PATCH body", async () => {
    const bodies: (string | undefined)[] = [];
    const fetchImpl: FetchLike = async (_input, init) => {
      bodies.push(typeof init?.body === "string" ? init.body : undefined);
      return new Response(JSON.stringify({ tags: { env: "prod" } }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    };
    const tools = createMcpTools(new VirtualNetworkGatewayClient({ fetch: fetchImpl }));
    const tags = tools.find((entry) => entry.name === "connections_update_tags");
    if (!tags) {
      throw new Error("tags tool missing");
    }
    const result = await tags.handler({
      subscriptionId: SUB,
      resourceGroupName: RG,
      virtualNetworkGatewayConnectionName: CONN,
      tags: { env: "prod" },
    });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(bodies[0] ?? "{}")).toEqual({ tags: { env: "prod" } });
    expect(tags.method).toBe("PATCH");
  });

  test("body tools reject a missing or malformed body before dispatch", async () => {
    const { fetch, urls } = recordingFetch();
    const tools = createMcpTools(new VirtualNetworkGatewayClient({ fetch }));
    const shared = tools.find((entry) => entry.name === "connections_set_shared_key");
    if (!shared) {
      throw new Error("shared key tool missing");
    }
    const path = { subscriptionId: SUB, resourceGroupName: RG, virtualNetworkGatewayConnectionName: CONN };
    expect((await shared.handler(path)).isError).toBe(true);
    expect((await shared.handler({ ...path, body: { value: 42 } })).isError).toBe(true);
    expect(urls).toHaveLength(0);
    expect((await shared.handler({ ...path, body: { value: "AzureAbc123" } })).isError).toBeUndefined();
    expect(urls).toHaveLength(1);
  });
});
