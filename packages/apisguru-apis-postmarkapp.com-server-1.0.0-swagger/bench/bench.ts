/**
 * Deterministic micro-benchmark for the Postmark SDK request pipeline and the
 * MCP tool dispatch path.
 *
 * Runs a fixed number of real dispatches against an in-process fetch stub and
 * prints `{"opsPerSec": number, "iterations": number}` as its last line.
 */
import { OrchidClient, type FetchLike } from "../src/client";
import { createMcpTools, type McpTool } from "../src/mcp";

const ITERATIONS = 10_000;

const payload = JSON.stringify({ ID: 1, Name: "orchid", TotalCount: 0, Bounces: [] });

const stubFetch: FetchLike = async () =>
  new Response(payload, { status: 200, headers: { "Content-Type": "application/json" } });

async function runSdkDispatch(client: OrchidClient, round: number): Promise<void> {
  switch (round % 4) {
    case 0:
      await client.getCurrentServerConfiguration();
      break;
    case 1:
      await client.getBounces({ count: 10, offset: 0, tag: "bench" });
      break;
    case 2:
      await client.getSingleTemplate("welcome");
      break;
    default:
      await client.sendEmail({ From: "a@b.c", To: "d@e.f", Subject: "bench" });
      break;
  }
}

function pickTool(tools: readonly McpTool[], name: string): McpTool {
  const tool = tools.find((entry) => entry.name === name);
  if (!tool) {
    throw new Error(`benchmark tool missing: ${name}`);
  }
  return tool;
}

async function runMcpDispatch(first: McpTool, second: McpTool, round: number): Promise<void> {
  await (round % 2 === 0 ? first : second).handler({});
}

async function main(): Promise<void> {
  const client = new OrchidClient({ fetch: stubFetch, baseUrl: "https://bench.local", maxRetries: 0 });
  const tools = createMcpTools(client);
  const stats = pickTool(tools, "get_delivery_stats");
  const config = pickTool(tools, "get_current_server_configuration");

  for (let warmup = 0; warmup < 200; warmup += 1) {
    await runSdkDispatch(client, warmup);
    await runMcpDispatch(stats, config, warmup);
  }

  const started = performance.now();
  for (let round = 0; round < ITERATIONS; round += 1) {
    await runSdkDispatch(client, round);
    await runMcpDispatch(stats, config, round);
  }
  const elapsedMs = performance.now() - started;
  const iterations = ITERATIONS * 2;
  const opsPerSec = Math.round((iterations / Math.max(elapsedMs, 0.001)) * 1000);

  console.log(JSON.stringify({ opsPerSec, iterations }));
}

await main();
