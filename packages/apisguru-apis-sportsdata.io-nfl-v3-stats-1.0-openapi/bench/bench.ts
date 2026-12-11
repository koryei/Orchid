/**
 * Micro-benchmark for the SDK dispatcher and the MCP tool layer.
 *
 * Measures real work only: URL resolution, path filling, schema validation
 * and MCP handler dispatch against an in-memory fetch, with no network and no
 * timers. The last printed line is the machine readable result.
 */
import { NflStatsClient, fillPath, pathFor } from "../src/client";
import { MCP_TOOLS, callTool } from "../src/mcp";

const ITERATIONS = 12_000;

const offlineFetch = (async (): Promise<Response> =>
  new Response(JSON.stringify([{ Team: "WAS" }]), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  })) as unknown as typeof globalThis.fetch;

function timeSync(iterations: number, work: (index: number) => void): number {
  const started = performance.now();
  for (let index = 0; index < iterations; index += 1) {
    work(index);
  }
  return performance.now() - started;
}

async function timeAsync(iterations: number, work: (index: number) => Promise<unknown>): Promise<number> {
  const started = performance.now();
  for (let index = 0; index < iterations; index += 1) {
    await work(index);
  }
  return performance.now() - started;
}

const client = new NflStatsClient({ fetch: offlineFetch, apiKey: "bench-key" });
const tools = MCP_TOOLS;

async function main(): Promise<void> {
  const urlMs = timeSync(ITERATIONS, (index) => {
    client.buildUrl(`/JSON/PlayerGameStatsByTeam/2019REG/${index % 18}/WAS`);
  });

  const pathMs = timeSync(ITERATIONS, (index) => {
    fillPath(pathFor("ScoresByWeek"), { format: "JSON", season: 2023, week: (index % 18) + 1 });
  });

  const dispatchMs = await timeAsync(ITERATIONS, async (index) => {
    await client.playerGameStatsByTeam("2019REG", String((index % 18) + 1), "WAS");
  });

  const schemaMs = timeSync(ITERATIONS, (index) => {
    const tool = tools[index % tools.length];
    tool?.inputSchema.safeParse({ season: "2023", week: "1" });
  });

  const mcpMs = await timeAsync(ITERATIONS, async (index) => {
    await callTool("ScoresByWeek", { season: "2023", week: String((index % 18) + 1) }, client);
  });

  const totalMs = urlMs + pathMs + dispatchMs + schemaMs + mcpMs;
  const opsPerSec = Math.round((ITERATIONS / totalMs) * 1000);

  console.log(
    `url=${Math.round(ITERATIONS / urlMs)}/s path=${Math.round(ITERATIONS / pathMs)}/s ` +
      `dispatch=${Math.round(ITERATIONS / dispatchMs)}/s schema=${Math.round(ITERATIONS / schemaMs)}/s ` +
      `mcp=${Math.round(ITERATIONS / mcpMs)}/s`
  );
  console.log(JSON.stringify({ opsPerSec, iterations: ITERATIONS }));
}

await main();
