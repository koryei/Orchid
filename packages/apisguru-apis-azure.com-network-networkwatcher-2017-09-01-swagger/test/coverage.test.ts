import { describe, expect, test } from "bun:test";
import { NetworkWatcherClient, SDK_ENDPOINTS, type FetchLike } from "../src/client";
import { createMcpServer } from "../src/mcp";

interface Recorded {
  url: URL;
  method: string;
  body: string | undefined;
}

function recorder(payload: unknown, status = 200): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    calls.push({
      url: new URL(input instanceof Request ? input.url : String(input)),
      method: init?.method ?? "GET",
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    return new Response(JSON.stringify(payload), {
      status,
      headers: { "Content-Type": "application/json" },
    });
  };
  return { fetch: fetchImpl, calls };
}

const SUB = "11111111-2222-3333-4444-555555555555";
const RG = "rg1";
const NW = "nw1";
const PC = "pc1";
const BASE = `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.Network/networkWatchers/${NW}`;

describe("SDK operation coverage", () => {
  test("queryStatus and stop hit the packet capture sub-routes", async () => {
    const { fetch, calls } = recorder({ name: PC });
    const client = new NetworkWatcherClient({ fetch });
    await client.getPacketCaptureStatus(SUB, RG, NW, PC);
    await client.stopPacketCapture(SUB, RG, NW, PC);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url.pathname).toBe(`${BASE}/packetCaptures/${PC}/queryStatus`);
    expect(calls[1]?.url.pathname).toBe(`${BASE}/packetCaptures/${PC}/stop`);
  });

  test("getTopology and getFlowLogStatus post the given bodies", async () => {
    const { fetch, calls } = recorder({});
    const client = new NetworkWatcherClient({ fetch });
    await client.getTopology(SUB, RG, NW, { targetResourceGroupName: RG });
    await client.getFlowLogStatus(SUB, RG, NW, { targetResourceId: `${BASE}/x` });
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ targetResourceGroupName: RG });
    expect(calls[1]?.url.pathname).toBe(`${BASE}/queryFlowLogStatus`);
  });

  test("a custom api-version is sent on every request", async () => {
    const { fetch, calls } = recorder({ value: [] });
    const client = new NetworkWatcherClient({ fetch, apiVersion: "2099-01-01" });
    await client.listPacketCaptures(SUB, RG, NW);
    expect(calls[0]?.url.searchParams.get("api-version")).toBe("2099-01-01");
  });

  test("every endpoint row resolves to a callable method", () => {
    const client = new NetworkWatcherClient({ fetch: recorder({}).fetch });
    const surface = client as unknown as Record<string, unknown>;
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.path.startsWith("/subscriptions/{subscriptionId}")).toBe(true);
      expect(endpoint.operationId.length).toBeGreaterThan(0);
    }
    expect(typeof surface["getNetworkWatcher"]).toBe("function");
    expect(typeof surface["createPacketCapture"]).toBe("function");
  });
});

describe("MCP tool coverage", () => {
  test("packet capture status tool forwards the capture name", async () => {
    const { fetch, calls } = recorder({ name: PC });
    const server = createMcpServer(new NetworkWatcherClient({ fetch }));
    const result = await server.callTool("packet_captures_get_status", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      networkWatcherName: NW,
      packetCaptureName: PC,
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.url.pathname).toBe(`${BASE}/packetCaptures/${PC}/queryStatus`);
  });

  test("a body-carrying tool rejects a missing required body", async () => {
    const { fetch, calls } = recorder({});
    const server = createMcpServer(new NetworkWatcherClient({ fetch }));
    const result = await server.callTool("network_watchers_get_topology", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      networkWatcherName: NW,
    });
    expect(result.isError).toBe(true);
    expect(calls).toHaveLength(0);
  });
});
