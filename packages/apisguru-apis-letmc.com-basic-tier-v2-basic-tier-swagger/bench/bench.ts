/**
 * Deterministic micro-benchmark for the LetMC SDK and MCP dispatch path.
 *
 * Runs a fixed number of real dispatches against an in-process fetch stub and
 * prints, as the last line, `{"opsPerSec": number, "iterations": number}`.
 */
import { OrchidClient, SDK_ENDPOINTS, type FetchLike } from "../src/client";
import { createMcpServer } from "../src/mcp";

const ITERATIONS = 10_000;

/** In-process fetch stub: no sockets, no timers, just a JSON response. */
const stub: FetchLike = async () => new Response('{"Count":0,"Data":[]}', { status: 200 });

/** Compact path of every endpoint, ready for `buildUrl`. */
const PATHS: readonly string[] = SDK_ENDPOINTS.map((entry) => entry.path.replace(/\{\w+\}/g, "x1"));

async function sdkDispatch(client: OrchidClient): Promise<void> {
  for (let i = 0; i < ITERATIONS; i += 1) {
    await client.getCompany({ shortName: "acme" });
  }
}

async function mcpDispatch(server: ReturnType<typeof createMcpServer>): Promise<void> {
  for (let i = 0; i < ITERATIONS; i += 1) {
    await server.callTool("list_areas", { shortName: "acme", offset: 0, count: 10 });
  }
}

function urlBuild(client: OrchidClient): void {
  for (let i = 0; i < ITERATIONS; i += 1) {
    client.buildUrl(PATHS[i % PATHS.length] ?? "/v2/tier2/acme/company", { offset: i, count: 25 });
  }
}

async function main(): Promise<void> {
  const client = new OrchidClient({ fetch: stub });
  const server = createMcpServer(client);

  const started = performance.now();
  await sdkDispatch(client);
  await mcpDispatch(server);
  urlBuild(client);
  const elapsed = performance.now() - started;

  const iterations = ITERATIONS * 3;
  const opsPerSec = Math.round((iterations / elapsed) * 1000);
  console.log(JSON.stringify({ opsPerSec, iterations }));
}

await main();
