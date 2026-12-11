/**
 * Deterministic micro-benchmark for the SDK and MCP dispatch paths.
 *
 * Runs at least 10,000 real dispatches against an in-process fetch stub
 * (no sockets, no timers) and prints the metrics as the LAST line:
 * `{"opsPerSec": N, "iterations": M}`.
 */
import { CognitoIdentityClient, type FetchLike } from "../src/client";
import { createMcpServer } from "../src/mcp";

const poolId = "us-east-1:0f0f0f0f-1111-2222-3333-444444444444";
const identityId = "us-east-1:aaaa1111-bbbb-2222-cccc-3333dddd4444";

const fetchStub: FetchLike = async (input, init) => {
  const headers = new Headers(init?.headers);
  const target = headers.get("X-Amz-Target") ?? "";
  const body = target.endsWith("GetId")
    ? { IdentityId: identityId }
    : { IdentityPoolId: poolId, echo: typeof input === "string" ? input.length : 0 };
  return new Response(JSON.stringify(body), {
    status: 200,
    headers: { "Content-Type": "application/x-amz-json-1.1" },
  });
};

const MIN_ITERATIONS = 10_000;
const SDK_ITERATIONS = 12_000;
const MCP_ITERATIONS = 2_000;

async function main(): Promise<void> {
  const client = new CognitoIdentityClient({ fetch: fetchStub, maxRetries: 0 });
  const server = createMcpServer(client);

  let iterations = 0;
  const started = performance.now();

  for (let i = 0; i < SDK_ITERATIONS; i += 1) {
    const result = await client.getId({ IdentityPoolId: poolId });
    if (result.IdentityId !== identityId) {
      throw new Error("sdk dispatch returned the wrong identity");
    }
    iterations += 1;
  }

  for (let i = 0; i < MCP_ITERATIONS; i += 1) {
    const result = await server.callTool("get_id", { IdentityPoolId: poolId });
    if (result.isError) {
      throw new Error("mcp dispatch failed");
    }
    iterations += 1;
  }

  const elapsedMs = Math.max(performance.now() - started, 0.001);
  if (iterations < MIN_ITERATIONS) {
    throw new Error(`benchmark ran only ${iterations} iterations`);
  }
  const opsPerSec = Math.round((iterations / elapsedMs) * 1000);
  console.log(JSON.stringify({ opsPerSec, iterations }));
}

await main();
