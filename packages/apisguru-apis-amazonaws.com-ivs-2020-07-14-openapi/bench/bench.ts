/**
 * Deterministic micro-benchmark for the IVS SDK and MCP dispatch layers.
 *
 * Runs at least 10,000 real dispatches through the SDK client (with an
 * in-process fetch stub, no sockets) and the MCP tool schema/handler path, and
 * prints the measured throughput as the last line of output.
 */
import { IvsClient } from "../src/client";
import { MCP_TOOLS, callTool } from "../src/mcp";

const CHANNEL_ARN = "arn:aws:ivs:us-east-1:123456789012:channel/abcdEFG";
const ITERATIONS = 10_000;
const WARMUP = 1_000;

function stubFetch(): typeof globalThis.fetch {
  const body = JSON.stringify({ channel: { arn: CHANNEL_ARN, name: "bench" } });
  return (async () =>
    new Response(body, {
      status: 200,
      headers: { "Content-Type": "application/json" },
    })) as unknown as typeof globalThis.fetch;
}

function makeClient(): IvsClient {
  return new IvsClient({ fetch: stubFetch(), baseUrl: "https://ivs.us-east-1.amazonaws.com" });
}

async function sdkDispatch(client: IvsClient): Promise<void> {
  await client.getChannel({ arn: CHANNEL_ARN });
  await client.listStreams({ maxResults: 10 });
  await client.listTagsForResource(CHANNEL_ARN);
}

async function mcpDispatch(client: IvsClient): Promise<void> {
  const tool = MCP_TOOLS[0];
  if (tool !== undefined) {
    tool.inputSchema.safeParse({ arns: [CHANNEL_ARN] });
  }
  await callTool("GetChannel", { arn: CHANNEL_ARN }, client);
}

async function run(iterations: number, client: IvsClient): Promise<number> {
  const started = performance.now();
  for (let i = 0; i < iterations; i += 1) {
    await sdkDispatch(client);
    await mcpDispatch(client);
  }
  const elapsedMs = performance.now() - started;
  return elapsedMs === 0 ? Number.POSITIVE_INFINITY : (iterations / elapsedMs) * 1000;
}

const client = makeClient();
await run(WARMUP, client);
const opsPerSec = await run(ITERATIONS, client);

const rounded = Number.isFinite(opsPerSec) ? Math.round(opsPerSec) : 0;
console.log(`bench: sdk+mcp dispatch, ${ITERATIONS} iterations, ${rounded} ops/sec`);
console.log(JSON.stringify({ opsPerSec: rounded, iterations: ITERATIONS }));
