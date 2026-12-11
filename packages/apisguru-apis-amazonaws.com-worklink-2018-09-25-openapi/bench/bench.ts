/**
 * Deterministic micro-benchmark for the WorkLink SDK and MCP dispatcher.
 *
 * Every iteration performs one real dispatch: half go straight through the
 * generated SDK method, half through the MCP tool handler (which bounds and
 * Zod-validates its input first). The transport is an in-memory fetch stub, so
 * the measured cost is the SDK/MCP work itself, not the network.
 *
 * The last line of stdout is the machine-readable result:
 * `{"opsPerSec": number, "iterations": number}`.
 */
import { WorklinkClient } from "../src/client";
import { callTool } from "../src/mcp";

const ITERATIONS = 20_000;
const FLEET_ARN = "arn:aws:worklink:us-east-1:123456789012:fleet/abcdef0123456789";

const fetchStub = (async (): Promise<Response> =>
  new Response('{"FleetSummaryList":[],"NextToken":null}', {
    status: 200,
    headers: { "Content-Type": "application/json" },
  })) as unknown as typeof globalThis.fetch;

async function runIterations(iterations: number): Promise<number> {
  const client = new WorklinkClient({
    fetch: fetchStub,
    maxRetries: 0,
    headers: { "X-Amz-Security-Token": "bench-session" },
  });

  const started = performance.now();
  for (let i = 0; i < iterations; i += 1) {
    if (i % 2 === 0) {
      await client.createFleet({ FleetName: "acme-fleet", DisplayName: "Acme" });
    } else {
      await callTool("ListFleets", { MaxResults: 10 }, client);
    }
  }
  const elapsedMs = performance.now() - started;
  return elapsedMs;
}

async function main(): Promise<void> {
  await runIterations(500);
  const elapsedMs = await runIterations(ITERATIONS);
  const opsPerSec = Math.round((ITERATIONS / Math.max(elapsedMs, 0.001)) * 1000);
  console.log(JSON.stringify({ opsPerSec, iterations: ITERATIONS }));
}

await main();
