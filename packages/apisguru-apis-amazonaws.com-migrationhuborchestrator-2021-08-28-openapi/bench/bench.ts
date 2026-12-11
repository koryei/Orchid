/**
 * Deterministic micro-benchmark: real SDK request dispatch plus real MCP tool
 * handler dispatch, driven by an in-memory transport.
 *
 * The last line printed is JSON: {"opsPerSec": number, "iterations": number}.
 */
import { MigrationHubOrchestratorClient } from "../src/client";
import { findTool } from "../src/mcp";

const ITERATIONS = 12_000;
const WORKFLOW = "wf-1234abcd";

const payload = JSON.stringify({ id: WORKFLOW, status: "IN_PROGRESS", totalSteps: 3 });

const transport = (): typeof globalThis.fetch =>
  (async () =>
    new Response(payload, {
      status: 200,
      headers: { "Content-Type": "application/json" },
    })) as unknown as typeof globalThis.fetch;

const client = new MigrationHubOrchestratorClient({
  fetch: transport(),
  timeoutMs: 60_000,
  maxRetries: 0,
});

const tool = findTool("GetWorkflow");
if (tool === undefined) {
  throw new Error("GetWorkflow tool is required for the benchmark");
}

async function run(): Promise<number> {
  let completed = 0;
  for (let i = 0; i < ITERATIONS; i += 1) {
    if (i % 2 === 0) {
      await client.getWorkflow(WORKFLOW);
    } else {
      await tool.handler({ id: WORKFLOW }, client);
    }
    completed += 1;
  }
  return completed;
}

const started = performance.now();
const iterations = await run();
const elapsedMs = Math.max(performance.now() - started, 0.001);
const opsPerSec = Math.round((iterations / elapsedMs) * 1000);

console.log(
  JSON.stringify({
    name: "sdk-mcp-dispatch",
    iterations,
    elapsedMs: Number(elapsedMs.toFixed(3)),
  })
);
console.log(JSON.stringify({ opsPerSec, iterations }));
