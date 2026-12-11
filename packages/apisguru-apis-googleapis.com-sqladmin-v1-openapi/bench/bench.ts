/**
 * Deterministic micro-benchmark for the Cloud SQL Admin SDK + MCP dispatch.
 *
 * Runs at least 10000 real dispatches (SDK method call -> URL build -> fetch ->
 * JSON decode, plus MCP tool validation and handler invocation) against an
 * in-process fetch stub, then prints `{"opsPerSec": N, "iterations": M}` as its
 * last line so the acceptance gate can parse it.
 */
import { OrchidClient, type FetchLike } from "../src/client";
import { createMcpServer } from "../src/mcp";

const ITERATIONS = 12_000;

const RESPONSE_BODY = JSON.stringify({ kind: "sql#operation", name: "op-1", status: "DONE" });

const stubFetch: FetchLike = async () => new Response(RESPONSE_BODY, { status: 200 });

async function main(): Promise<void> {
  const client = new OrchidClient({ fetch: stubFetch, accessToken: "bench-token", maxRetries: 0 });
  const server = createMcpServer(client);

  const sdkCall = (index: number): Promise<unknown> =>
    index % 2 === 0
      ? client.getInstance({ project: "proj", instance: "inst" })
      : client.listOperations({ project: "proj", maxResults: 10 });

  const mcpCall = (): Promise<unknown> =>
    server.callTool("sql_instances_get", { project: "proj", instance: "inst" });

  let iterations = 0;
  const started = performance.now();
  for (let index = 0; index < ITERATIONS; index += 1) {
    await sdkCall(index);
    iterations += 1;
    if (index % 2 === 0) {
      await mcpCall();
      iterations += 1;
    }
  }
  const elapsedMs = performance.now() - started;
  const opsPerSec = Math.round((iterations / elapsedMs) * 1000);
  console.log(JSON.stringify({ opsPerSec, iterations }));
}

await main();
