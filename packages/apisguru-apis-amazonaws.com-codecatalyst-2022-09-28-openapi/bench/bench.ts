/**
 * Deterministic dispatch benchmark for the Amazon CodeCatalyst SDK and MCP
 * server. Runs entirely against an in-process fetch stub so the measured
 * throughput reflects request construction, header hardening, retry bookkeeping
 * and MCP schema validation rather than network latency.
 */
import { CodeCatalystClient, type JsonObject } from "../src/client";
import { findTool } from "../src/mcp";

const ITERATIONS = 20_000;

const PAYLOAD: JsonObject = { identity: "bench-user", items: [], nextToken: "n" };

function stubFetch(): typeof globalThis.fetch {
  const impl = async (input: string | URL | Request): Promise<Response> => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    if (!url.startsWith("https://")) {
      throw new Error("benchmark stub only accepts absolute URLs");
    }
    return new Response(JSON.stringify(PAYLOAD), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  };
  return impl as typeof globalThis.fetch;
}

async function run(): Promise<{ opsPerSec: number; iterations: number }> {
  const client = new CodeCatalystClient({
    fetch: stubFetch(),
    maxRetries: 0,
    tokenProvider: () => "bench-token",
  });
  const verify = findTool("VerifySession");
  const getSpace = findTool("GetSpace");
  if (verify === undefined || getSpace === undefined) {
    throw new Error("benchmark requires the VerifySession and GetSpace MCP tools");
  }

  // Warm-up keeps the first-call JIT/compile cost out of the measurement.
  for (let i = 0; i < 100; i += 1) {
    await client.verifySession();
    await getSpace.handler({ name: "bench-space" }, client);
  }

  const started = performance.now();
  for (let i = 0; i < ITERATIONS; i += 1) {
    if (i % 2 === 0) {
      await verify.handler({}, client);
    } else {
      await getSpace.handler({ name: `bench-space-${i}` }, client);
    }
  }
  const elapsed = performance.now() - started;
  const opsPerSec = Math.round((ITERATIONS / Math.max(elapsed, 0.001)) * 1000);
  return { opsPerSec, iterations: ITERATIONS };
}

const metrics = await run();
console.log(`bench: ${metrics.iterations} dispatches at ${metrics.opsPerSec} ops/sec`);
console.log(JSON.stringify(metrics));
