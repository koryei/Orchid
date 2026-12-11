/**
 * Deterministic micro-benchmark for the EFS SDK and MCP dispatch layer.
 *
 * Every iteration performs one real SDK request through the full transport
 * (URL building, header merge, retry loop, body parsing) and one real MCP tool
 * dispatch through the Zod schema and handler, against an in-process fetch
 * that returns a fixed JSON payload. The last printed line is
 * `{"opsPerSec": N, "iterations": M}`.
 */
import { EfsClient } from "../src/client";
import { callTool } from "../src/mcp";

const ITERATIONS = 10_000;
const PAYLOAD = JSON.stringify({
  FileSystems: [{ FileSystemId: "fs-01234567", LifeCycleState: "available" }],
  NextMarker: "next",
});

function benchFetch(): typeof globalThis.fetch {
  const impl = (): Promise<Response> =>
    Promise.resolve(
      new Response(PAYLOAD, {
        status: 200,
        headers: { "Content-Type": "application/json" },
      })
    );
  return impl as unknown as typeof globalThis.fetch;
}

async function run(): Promise<void> {
  const client = new EfsClient({ fetch: benchFetch(), maxRetries: 0 });
  const start = performance.now();
  for (let i = 0; i < ITERATIONS; i += 1) {
    await client.describeFileSystems({ MaxItems: 10, Marker: "m" });
    await callTool("DescribeFileSystems", { MaxItems: 10 }, client);
  }
  const elapsedMs = performance.now() - start;
  const iterations = ITERATIONS * 2;
  const opsPerSec = Math.round((iterations / Math.max(elapsedMs, 0.001)) * 1000);
  console.log(JSON.stringify({ opsPerSec, iterations }));
}

await run();
