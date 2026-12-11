/**
 * Deterministic micro-benchmark of real SDK request building and MCP tool
 * dispatch. A local `Bun.serve` mock answers every request with a small JSON
 * payload, so the measured work is the actual client pipeline (URL building,
 * header sanitising, retry bookkeeping, JSON parsing) plus the MCP schema
 * validation and handler dispatch.
 *
 * The last printed line is JSON: {"opsPerSec": number, "iterations": number}.
 */
import { OrchidClient, type FetchLike } from "../src/client";
import { ENDPOINT_ROWS, createMcpTools } from "../src/mcp";

const ITERATIONS = 12_000;
const PARAMS = { subscriptionId: "sub-1", resourceGroupName: "rg1", loadBalancerName: "lb1" };
const PAYLOAD = JSON.stringify({ value: [{ id: "lb1", name: "lb1" }] });

function listen(): ReturnType<typeof Bun.serve> {
  const handler = (): Response =>
    new Response(PAYLOAD, { status: 200, headers: { "Content-Type": "application/json" } });
  try {
    return Bun.serve({ port: 0, fetch: handler });
  } catch {
    let lastError: unknown;
    for (let port = 34_200; port < 34_300; port += 1) {
      try {
        return Bun.serve({ port, fetch: handler });
      } catch (error) {
        lastError = error;
      }
    }
    throw lastError instanceof Error ? lastError : new Error("Could not bind the benchmark server");
  }
}

const server = listen();
const fetchFn: FetchLike = (input, init) => globalThis.fetch(input, init);
const client = new OrchidClient({
  fetch: fetchFn,
  baseUrl: `http://127.0.0.1:${server.port}`,
  maxRetries: 0,
  accessToken: "benchmark-token",
});
const tools = createMcpTools(client);
const listTool = tools.find((tool) => tool.name === "load_balancers_list");
const probeTool = tools.find((tool) => tool.name === "load_balancer_probes_get");
if (!listTool || !probeTool) {
  server.stop(true);
  throw new Error("Benchmark requires the load_balancers_list and load_balancer_probes_get tools");
}

async function sample(index: number): Promise<void> {
  if (index % 3 === 0) {
    await client.loadBalancersList(PARAMS);
  } else if (index % 3 === 1) {
    await listTool.handler(PARAMS);
  } else {
    await probeTool.handler({ ...PARAMS, probeName: "probe1" });
  }
}

// Warm-up: lets the mock server, the URL cache and the Zod schemas settle.
for (let index = 0; index < 200; index += 1) {
  await sample(index);
}

const started = performance.now();
for (let index = 0; index < ITERATIONS; index += 1) {
  await sample(index);
}
const elapsedMs = performance.now() - started;

server.stop(true);

const opsPerSec = Math.round((ITERATIONS / elapsedMs) * 1000);
console.error(
  `bench: ${ITERATIONS} dispatches over ${ENDPOINT_ROWS.length} endpoints in ${elapsedMs.toFixed(1)} ms`
);
console.log(JSON.stringify({ opsPerSec, iterations: ITERATIONS }));
