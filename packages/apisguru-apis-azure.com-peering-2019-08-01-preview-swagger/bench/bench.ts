/**
 * Deterministic micro-benchmark: dispatches real SDK requests and real MCP
 * tool calls against an in-memory transport and prints the throughput.
 *
 * Run with `bun bench/bench.ts`. The last line is JSON:
 * `{"opsPerSec": number, "iterations": number}`.
 */

import { OrchidClient, type FetchLike } from "../src/client";
import { createMcpServer } from "../src/mcp";
import { encodePayload, guardInput } from "../src/security";

const ITERATIONS = 12_000;
const WARMUP = 500;
const SUB = "subId";
const RG = "MyResourceGroup";
const PEERING = "MyPeering";

/** In-memory transport answering every request with a small JSON document. */
const memoryFetch: FetchLike = async (_input, init) => {
  const method = init?.method ?? "GET";
  const empty = method === "DELETE" || method === "PATCH";
  const body = empty
    ? null
    : JSON.stringify({
        value: [
          { name: PEERING, kind: "Exchange", properties: { provisioningState: "Succeeded" } },
        ],
      });
  return new Response(body, {
    status: empty ? 204 : 200,
    headers: { "Content-Type": "application/json", ETag: '"bench"' },
  });
};

const client = new OrchidClient({
  fetch: memoryFetch,
  accessToken: "bench-token",
  maxRetries: 0,
  baseDelayMs: 0,
});
const server = createMcpServer(client);

const dispatch: readonly (() => Promise<unknown>)[] = [
  () => client.listOperations(),
  () => client.listPeerings(SUB),
  () => client.getPeering(SUB, RG, PEERING),
  () => client.listPrefixes(SUB, RG, "svc"),
  () => client.deletePeering(SUB, RG, PEERING),
  () => server.callTool("peerings_list_by_subscription", { subscriptionId: SUB }),
  () =>
    server.callTool("peerings_get", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      peeringName: PEERING,
    }),
  () => server.callTool("operations_list", {}),
];

/** Serialization and input guard micro-tasks, also counted as dispatches. */
function syncWork(index: number): void {
  if (index % 2 === 0) {
    encodePayload({ tags: { env: "bench", index }, properties: { prefix: "10.0.0.0/24" } });
  } else {
    guardInput({ subscriptionId: SUB, resourceGroupName: RG, peeringName: `p-${index}` });
  }
}

async function run(iterations: number): Promise<void> {
  for (let index = 0; index < iterations; index += 1) {
    syncWork(index);
    const task = dispatch[index % dispatch.length];
    if (task !== undefined) {
      await task();
    }
  }
}

await run(WARMUP);

const started = performance.now();
await run(ITERATIONS);
const elapsedMs = performance.now() - started;
const opsPerSec = Math.round((ITERATIONS / elapsedMs) * 1000);

console.log(
  JSON.stringify({ opsPerSec, iterations: ITERATIONS, elapsedMs: Number(elapsedMs.toFixed(2)) })
);
