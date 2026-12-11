/**
 * Deterministic micro-benchmark for the Anchore SDK and MCP dispatch path.
 *
 * Every iteration exercises real code: URL construction with path and query
 * parameters, header assembly, JSON decoding, and (for the MCP half) Zod input
 * validation plus tool dispatch. The mock transport returns a pre-serialized
 * payload so the measurement reflects SDK work rather than network latency.
 */
import { OrchidClient, type FetchLike } from "../src/client";
import { createMcpServer } from "../src/mcp";

const ITERATIONS = 12_000;

const payload = JSON.stringify([{ imageDigest: "sha256:deadbeef", status: "analyzed" }]);

const fetchImpl: FetchLike = async () => new Response(payload, { status: 200 });

const client = new OrchidClient({
  fetch: fetchImpl,
  baseUrl: "https://engine.bench/v1",
  token: "bench-token",
  account: "bench-account",
});

const server = createMcpServer(client);

async function run(): Promise<number> {
  const started = performance.now();
  let completed = 0;
  for (let i = 0; i < ITERATIONS; i += 1) {
    const digest = `sha256:${i.toString(16)}`;
    const image = await client.getImage(digest, { query: { history: i % 2 === 0 } });
    if (image.length !== 1) {
      throw new Error("unexpected SDK payload");
    }
    const tool = await server.callTool("get_image", { imageDigest: digest });
    if (tool.isError) {
      throw new Error("unexpected MCP error");
    }
    completed += 2;
  }
  const elapsedMs = performance.now() - started;
  const opsPerSec = Math.round((completed / elapsedMs) * 1000);
  return opsPerSec;
}

const opsPerSec = await run();
console.log(JSON.stringify({ opsPerSec, iterations: ITERATIONS * 2 }));
