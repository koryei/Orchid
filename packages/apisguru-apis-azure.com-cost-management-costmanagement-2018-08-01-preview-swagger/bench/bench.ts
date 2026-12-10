/**
 * Deterministic micro-benchmark of SDK and MCP dispatch.
 *
 * Runs a fixed number of iterations against an in-memory fetch stub (no
 * network, no timers) and prints the measured throughput as JSON on the last
 * line: `{"opsPerSec": number, "iterations": number}`.
 */
import { OrchidClient } from "../src/client";
import type { FetchLike } from "../src/http";
import { createMcpServer } from "../src/mcp";

const ITERATIONS = 10_000;
const SUB = "55312978-ba1b-415c-9304-c6b9c43c0481";
const RG = "my-rg";

const payload = JSON.stringify({
  value: [{ name: "Microsoft.CostManagement/query/read", properties: { status: "Active" } }],
  nextLink: "https://management.azure.com/next",
});

const fetchStub: FetchLike = async () => new Response(payload, { status: 200 });

const client = new OrchidClient({
  fetch: fetchStub,
  accessToken: "bench-token",
  maxRetries: 0,
  timeoutMs: 0,
});

const server = createMcpServer(client);

async function run(): Promise<number> {
  let completed = 0;
  for (let i = 0; i < ITERATIONS; i += 1) {
    if (i % 2 === 0) {
      const result = await client.alertsList({ subscriptionId: SUB }, { top: 10 });
      if (result.value?.length !== 1) {
        throw new Error("unexpected SDK response");
      }
    } else {
      const result = await server.callTool("connector_get", {
        subscriptionId: SUB,
        resourceGroupName: RG,
        connectorName: "aws-connector",
      });
      if (result.isError !== undefined) {
        throw new Error(`unexpected MCP error: ${result.content[0]?.text ?? ""}`);
      }
    }
    completed += 1;
  }
  return completed;
}

const started = performance.now();
const iterations = await run();
const elapsedMs = performance.now() - started;
const opsPerSec = Math.round((iterations / elapsedMs) * 1000);

console.log(JSON.stringify({ opsPerSec, iterations }));
