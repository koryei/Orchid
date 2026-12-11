/**
 * Deterministic micro-benchmark: real SDK + MCP dispatch iterations.
 *
 * Prints `{"opsPerSec": number, "iterations": number}` as its last line.
 */
import { RunHistoryClient, type FetchLike, type WorkspaceScope } from "../src/client";
import { createMcpServer } from "../src/mcp";

const SCOPE: WorkspaceScope = {
  subscriptionId: "11111111-2222-3333-4444-555555555555",
  resourceGroupName: "rg-ml",
  workspaceName: "ws-ml",
};

const ITERATIONS = 12_000;
const EXPERIMENT = "exp-1";
const RUN = "run-1";

const fetchImpl: FetchLike = async () =>
  new Response(JSON.stringify({ runId: RUN, status: "Completed" }), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });

const client = new RunHistoryClient({ fetch: fetchImpl, token: "bench-token" });
const server = createMcpServer(client);

async function dispatch(index: number): Promise<void> {
  if (index % 2 === 0) {
    const run = await client.getRun(SCOPE, EXPERIMENT, RUN);
    if (run.runId !== RUN) {
      throw new Error("unexpected SDK payload");
    }
    return;
  }
  const result = await server.callTool("runs_get", { ...SCOPE, experimentName: EXPERIMENT, runId: RUN });
  if (result.isError === true) {
    throw new Error("unexpected MCP error");
  }
}

const started = performance.now();
for (let index = 0; index < ITERATIONS; index += 1) {
  await dispatch(index);
}
const elapsedMs = performance.now() - started;

const opsPerSec = Math.round((ITERATIONS / elapsedMs) * 1000);
console.log(JSON.stringify({ opsPerSec, iterations: ITERATIONS }));
