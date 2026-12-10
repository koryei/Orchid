/**
 * Deterministic micro-benchmark for the Cloud Healthcare SDK + MCP dispatch.
 *
 * Runs >= 10000 real dispatches (URL building, header assembly, mock HTTP
 * round-trip through the client, and MCP tool schema parse + handler call) and
 * prints a single JSON metrics line: {"opsPerSec": N, "iterations": M}.
 */
import { HealthcareClient, buildUrl, type FetchLike } from "../src/client.js";
import { MCP_TOOLS, callTool, createToolContext } from "../src/mcp.js";

const ITERATIONS = 10_000;
const BASE = "https://healthcare.test";
const PARENT = "projects/p/locations/l";

const okFetch: FetchLike = async () =>
  new Response(JSON.stringify({ name: PARENT, datasets: [] }), {
    status: 200,
    headers: { "content-type": "application/json" },
  });

const tool = MCP_TOOLS.find((candidate) => candidate.name === "healthcare_datasetsList");
if (!tool) throw new Error("benchmark requires the healthcare_datasetsList tool");

const client = new HealthcareClient({ baseUrl: BASE, fetch: okFetch });
const context = createToolContext({ baseUrl: BASE, fetch: okFetch });
const toolInput = { parent: PARENT, pageSize: 10 };

async function run(): Promise<void> {
  for (let index = 0; index < ITERATIONS; index++) {
    buildUrl(BASE, "/v1beta1/{parent}/datasets", { parent: PARENT }, { pageSize: index % 100 });
    tool.inputSchema.parse(toolInput);
    await client.datasetsList(PARENT, { pageSize: index % 100 });
    await callTool(tool.name, toolInput, context);
  }
}

const started = performance.now();
await run();
const elapsedMs = performance.now() - started;
const opsPerSec = Math.round((ITERATIONS / elapsedMs) * 1000);
console.log(JSON.stringify({ opsPerSec, iterations: ITERATIONS }));
