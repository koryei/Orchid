/**
 * Deterministic micro-benchmark for the Azure Network Watcher SDK and MCP
 * dispatch path.
 *
 * Measures real dispatches (URL building, header assembly, JSON parsing and
 * the MCP Zod validation + handler wiring) against an in-process fetch, then
 * prints a single JSON line with the measured throughput.
 */

import { NetworkWatcherClient, type FetchLike } from "../src/client";
import { createMcpTools } from "../src/mcp";

const SUB = "1e3ff1c0-771a-4119-a03b-be82a51e232d";
const RG = "rg1";
const NW = "nw1";
const ITERATIONS = 10_000;

const PAYLOAD = JSON.stringify({ value: [{ name: NW, location: "eastus" }] });

/** Zero-latency in-memory transport so the benchmark measures SDK overhead. */
const fetchImpl: FetchLike = async () => new Response(PAYLOAD, { status: 200, headers: { "Content-Type": "application/json" } });

const client = new NetworkWatcherClient({ fetch: fetchImpl, accessToken: "bench-token" });
const tools = createMcpTools(client);
const listAllTool = tools.find((tool) => tool.name === "network_watchers_list_all");
if (listAllTool === undefined) {
  throw new Error("bench requires the network_watchers_list_all tool");
}

async function bench(): Promise<number> {
  const started = performance.now();
  for (let index = 0; index < ITERATIONS; index += 1) {
    // Alternate the SDK dispatch and the MCP dispatch so both paths are measured.
    if (index % 2 === 0) {
      await client.networkWatchersGet(SUB, RG, `${NW}-${index % 16}`);
    } else {
      const result = await listAllTool.handler({ subscriptionId: SUB });
      if (result.isError === true) {
        throw new Error("bench MCP dispatch failed");
      }
    }
  }
  const elapsedMs = performance.now() - started;
  return Math.round((ITERATIONS / elapsedMs) * 1000);
}

const opsPerSec = await bench();
console.log(JSON.stringify({ opsPerSec, iterations: ITERATIONS }));
