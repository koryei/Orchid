import { OrchidClient } from "../src/client";
import { createMcpTools } from "../src/mcp";

/**
 * Deterministic micro-benchmark of real SDK and MCP dispatch.
 *
 * Every iteration performs one full dispatch through the generated SDK
 * operation surface (URL building, header assembly, fetch, JSON parsing) or
 * through an MCP tool handler (Zod validation plus the SDK call), against an
 * in-process fetch stub so the number only reflects Orchid's own work.
 */

const ITERATIONS = 10_000;

const payload = { value: [{ name: "Microsoft.DataShare/operations/read" }] };

const stubFetch = async (): Promise<Response> =>
  new Response(JSON.stringify(payload), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });

const client = new OrchidClient({ fetch: stubFetch, accessToken: "bench-token" });
const operationsTool = createMcpTools(client).find((tool) => tool.name === "operations_list");

if (operationsTool === undefined) {
  throw new Error("operations_list tool missing from the MCP catalogue");
}

const started = performance.now();

for (let index = 0; index < ITERATIONS; index += 1) {
  if (index % 2 === 0) {
    await client.operationsList();
  } else {
    await operationsTool.handler({});
  }
}

const elapsedMs = performance.now() - started;
const opsPerSec = Math.round(ITERATIONS / (elapsedMs / 1000));

console.log(JSON.stringify({ opsPerSec, iterations: ITERATIONS }));
