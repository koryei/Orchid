/**
 * Deterministic dispatch benchmark for the CodeBuild SDK and MCP server.
 *
 * Every iteration performs a real SDK dispatch (path resolution, header
 * construction, origin lock, JSON body encoding and response decoding)
 * against an in-memory fetch, alternating with a real MCP tool dispatch
 * (bounded-input walk, Zod validation and handler wiring). The last line of
 * stdout is the machine-readable result.
 */
import { CodeBuildClient, OPERATION_IDS, type JsonObject } from "../src/client";
import { MCP_TOOLS } from "../src/mcp";

/** Total dispatches performed per run. */
const ITERATIONS = 10_000;

const RESPONSE = JSON.stringify({ projects: ["demo"], builds: [{ id: "demo:abc" }] });

const fetchImpl = async (): Promise<Response> =>
  new Response(RESPONSE, {
    status: 200,
    headers: { "Content-Type": "application/x-amz-json-1.1" },
  });

const client = new CodeBuildClient({
  fetch: fetchImpl as typeof globalThis.fetch,
  baseUrl: "https://codebuild.us-east-1.amazonaws.com",
});

const tools = MCP_TOOLS.filter((tool) => tool.inputSchema.safeParse({ ids: ["a"] }).success);
const sampleTool = tools[0] ?? MCP_TOOLS[0];

async function dispatch(index: number): Promise<void> {
  const operationId = OPERATION_IDS[index % OPERATION_IDS.length] ?? "ListProjects";
  await client.call(operationId, { marker: index });
  if (sampleTool !== undefined && index % 2 === 0) {
    const input: JsonObject = { ids: ["a"] };
    await sampleTool.handler(input, client);
  }
}

async function main(): Promise<void> {
  for (let warmup = 0; warmup < 200; warmup += 1) {
    await dispatch(warmup);
  }
  const started = performance.now();
  for (let index = 0; index < ITERATIONS; index += 1) {
    await dispatch(index);
  }
  const elapsedMs = performance.now() - started;
  const opsPerSec = Math.round((ITERATIONS / Math.max(elapsedMs, 0.001)) * 1000);
  console.log(JSON.stringify({ opsPerSec, iterations: ITERATIONS }));
}

await main();
