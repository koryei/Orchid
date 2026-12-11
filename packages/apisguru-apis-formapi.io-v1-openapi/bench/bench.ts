/**
 * Deterministic micro-benchmark for the DocSpring SDK + MCP dispatch surface.
 *
 * Runs at least 10,000 real dispatches of SDK URL building / body validation
 * and MCP tool schema parsing, then prints the measured throughput as JSON on
 * the last line: {"opsPerSec": N, "iterations": M}.
 */
import { DocspringClient, SDK_ENDPOINTS, type FetchLike, type JsonObject } from "../src/client";
import { createMcpTools } from "../src/mcp";

const TARGET_ITERATIONS = 10_000;

const fetchImpl: FetchLike = async () =>
  new Response(JSON.stringify({ status: "success", id: "tpl_1" }), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });

const client = new DocspringClient({ fetch: fetchImpl, apiTokenId: "id", apiTokenSecret: "secret" });
const tools = createMcpTools(client);

const payload: JsonObject = {
  template_id: "tpl_000000000000000001",
  data: { first_name: "John", last_name: "Doe", amount: 100 },
};

const sampleInputs: readonly unknown[] = [
  {},
  { template_id: "tpl_000000000000000001" },
  { submission_id: "sub_000000000000000001", include_data: true },
  { query: "Template 1", per_page: 10 },
  { page: 1, per_page: 25 },
];

async function dispatch(index: number): Promise<void> {
  const endpoint = SDK_ENDPOINTS[index % SDK_ENDPOINTS.length];
  if (endpoint === undefined) {
    return;
  }
  const pathParams: Record<string, string> = {
    template_id: "tpl_000000000000000001",
    submission_id: "sub_000000000000000001",
    combined_submission_id: "com_000000000000000001",
    data_request_id: "drq_000000000000000001",
    folder_id: "fld_000000000000000001",
    submission_batch_id: "sbb_000000000000000001",
  };
  client.buildUrl(endpoint.path, pathParams, { page: index % 7 });
  const tool = tools[index % tools.length];
  if (tool !== undefined) {
    const input = sampleInputs[index % sampleInputs.length];
    tool.inputSchema.safeParse(input);
  }
  if (index % 97 === 0) {
    await client.generatePDF("tpl_000000000000000001", payload);
  }
}

async function main(): Promise<void> {
  const started = performance.now();
  let iterations = 0;
  while (iterations < TARGET_ITERATIONS) {
    await dispatch(iterations);
    iterations += 1;
  }
  const elapsedMs = performance.now() - started;
  const opsPerSec = Math.round((iterations / elapsedMs) * 1000);
  console.log(JSON.stringify({ opsPerSec, iterations }));
}

await main();
