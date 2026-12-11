/**
 * Deterministic micro-benchmark: measures real SDK request dispatch and MCP
 * tool dispatch throughput against an in-memory fetch double, then prints
 * `{"opsPerSec": number, "iterations": number}` on the last line.
 */
import { createClient } from "../src/client.js";
import { createMcpTools } from "../src/mcp.js";

const ITERATIONS = 12_000;

const RESPONSE_BODY = JSON.stringify([
  { faceId: "bench-face", faceRectangle: { top: 1, left: 2, width: 3, height: 4 } },
]);

function makeFetch(): typeof globalThis.fetch {
  const impl = async (): Promise<Response> =>
    new Response(RESPONSE_BODY, { status: 200, headers: { "Content-Type": "application/json" } });
  return impl as unknown as typeof globalThis.fetch;
}

async function main(): Promise<void> {
  const fetchFn = makeFetch();
  const client = createClient({ fetch: fetchFn, subscriptionKey: "bench-key" });
  const tools = createMcpTools({ fetch: fetchFn });
  const snapshotList = tools.find((entry) => entry.name === "snapshot_list");
  if (!snapshotList) throw new Error("snapshot_list tool is required for the benchmark");
  const parsed = snapshotList.inputSchema.parse({ type: "FaceList", applyScope: ["scope-a"] });

  // Warm-up so JIT compilation does not skew the measured window.
  for (let i = 0; i < 500; i++) {
    await client.listSnapshots({ type: "FaceList", applyScope: ["scope-a"] });
    await snapshotList.handler(parsed);
  }

  const startedAt = performance.now();
  for (let i = 0; i < ITERATIONS; i++) {
    await client.listSnapshots({ type: "FaceList", applyScope: ["scope-a"] });
    await snapshotList.handler(parsed);
  }
  const elapsedMs = performance.now() - startedAt;
  const dispatched = ITERATIONS * 2;
  const opsPerSec = Math.round((dispatched / elapsedMs) * 1000);

  console.log(JSON.stringify({ opsPerSec, iterations: dispatched }));
}

await main();
