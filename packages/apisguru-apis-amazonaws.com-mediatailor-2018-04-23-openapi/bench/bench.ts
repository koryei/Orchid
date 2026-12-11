/**
 * Deterministic micro-benchmark for the MediaTailor SDK + MCP dispatch path.
 *
 * Measures real client dispatch (URL building, header assembly, JSON decoding)
 * and real MCP tool dispatch (Zod validation + handler execution) against an
 * in-memory fetch, then prints the metrics as JSON on the last line.
 */
import { OrchidClient } from "../src/client";
import { createMcpServer, createMcpTools } from "../src/mcp";

const ITERATIONS = 12_000;

const fetchImpl = async (): Promise<Response> =>
  new Response(JSON.stringify({ Items: [{ ChannelName: "chan-1" }] }), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });

async function runSdk(client: OrchidClient): Promise<void> {
  await client.listChannels({ maxResults: 10 });
  await client.describeChannel("chan-1");
  await client.untagResource("arn:aws:mediatailor:us-east-1:1:channel/chan-1", ["env"]);
}

async function runMcp(mcp: ReturnType<typeof createMcpServer>): Promise<void> {
  await mcp.callTool("list_channels", { maxResults: 5 });
  await mcp.callTool("describe_channel", { ChannelName: "chan-1" });
}

async function main(): Promise<void> {
  const client = new OrchidClient({ fetch: fetchImpl, auth: "AWS4-HMAC-SHA256 Credential=bench" });
  const mcp = createMcpServer(client);
  const tools = createMcpTools(client);
  if (tools.length === 0) {
    throw new Error("MCP tool catalogue is empty");
  }

  // Warm-up keeps the first JIT pass out of the measured window.
  for (let i = 0; i < 100; i += 1) {
    await runSdk(client);
    await runMcp(mcp);
  }

  const started = performance.now();
  for (let i = 0; i < ITERATIONS; i += 1) {
    await runSdk(client);
    await runMcp(mcp);
  }
  const elapsedMs = performance.now() - started;
  const opsPerSec = Math.round((ITERATIONS / elapsedMs) * 1000);

  console.log(JSON.stringify({ opsPerSec, iterations: ITERATIONS }));
}

await main();
