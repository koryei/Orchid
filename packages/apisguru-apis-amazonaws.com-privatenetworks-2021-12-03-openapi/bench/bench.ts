/**
 * Deterministic micro-benchmark of real SDK and MCP dispatch.
 *
 * Every iteration performs one SDK call (path filling, query building, URL
 * resolution, fetch, JSON parsing) and one MCP tool dispatch (Zod parse, safe
 * JSON walk, handler) against an in-process fetch stub, so the number reflects
 * the actual request pipeline rather than an empty loop.
 *
 * Prints JSON {"opsPerSec": N, "iterations": M} as the last line.
 */
import { PrivateNetworksClient } from "../src/client";
import { callTool } from "../src/mcp";

const ITERATIONS = 10_000;
const NETWORK_ARN = "arn:aws:private-networks:us-east-1:123456789012:network/8a1b2c3d";

const payload = JSON.stringify({ network: { networkArn: NETWORK_ARN, status: "AVAILABLE" } });

function stubFetch(): typeof globalThis.fetch {
  const responder = async (): Promise<Response> =>
    new Response(payload, {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  return responder as unknown as typeof globalThis.fetch;
}

const client = new PrivateNetworksClient({
  baseUrl: "https://private-networks.us-east-1.amazonaws.com",
  fetch: stubFetch(),
  maxRetries: 0,
});

async function run(iterations: number): Promise<number> {
  const started = performance.now();
  for (let index = 0; index < iterations; index += 1) {
    await client.getNetwork({ networkArn: NETWORK_ARN });
    await callTool("GetNetwork", { networkArn: NETWORK_ARN }, client);
  }
  const elapsedMs = performance.now() - started;
  const ops = iterations * 2;
  return Math.round((ops / elapsedMs) * 1000);
}

const opsPerSec = await run(ITERATIONS);
console.log(JSON.stringify({ opsPerSec, iterations: ITERATIONS }));
