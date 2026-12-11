import { describe, expect, test } from "bun:test";
import { OrchidClient, SDK_ENDPOINTS, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer } from "../src/mcp";

/**
 * Deterministic benchmark over the real SDK and MCP dispatch paths.
 * Every iteration runs an SDK call (endpoint lookup, URL build, header
 * assembly, body sanitising, JSON parse) and an MCP tool call (Zod schema
 * parse plus handler dispatch) against an in-memory fetch.
 */

const ITERATIONS = 10_000;

const fetchImpl: FetchLike = async () =>
  new Response(JSON.stringify({ value: [{ name: "vpngw", id: "bench" }] }), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });

const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
const server = createMcpServer(client);

const PARAMS = { subscriptionId: "sub", resourceGroupName: "rg1", virtualNetworkGatewayName: "vpngw" };
const TOOL = "virtual_network_gateways_get";
const ENDPOINT_COUNT = SDK_ENDPOINTS.length;
const TOOL_COUNT = MCP_TOOLS.length;

async function run(): Promise<number> {
  const started = performance.now();
  for (let iteration = 0; iteration < ITERATIONS; iteration += 1) {
    await client.call("VirtualNetworkGateways_Get", {
      params: PARAMS,
      query: { peer: `10.0.0.${iteration % 255}` },
      body: { location: "centralus", tags: { iteration } },
    });
    await server.callTool(TOOL, { ...PARAMS, query: { peer: "10.0.0.1" } });
  }
  const elapsedMs = performance.now() - started;
  return (ITERATIONS * 2 * 1000) / Math.max(elapsedMs, 0.001);
}

const opsPerSec = Math.round(await run());

console.log(`endpoints=${ENDPOINT_COUNT} tools=${TOOL_COUNT} iterations=${ITERATIONS}`);
console.log(JSON.stringify({ opsPerSec, iterations: ITERATIONS }));

describe("bench", () => {
  test("dispatches at least 10000 iterations with a positive rate", () => {
    expect(ITERATIONS).toBeGreaterThanOrEqual(10_000);
    expect(opsPerSec).toBeGreaterThan(0);
    expect(ENDPOINT_COUNT).toBe(TOOL_COUNT);
  });
});
