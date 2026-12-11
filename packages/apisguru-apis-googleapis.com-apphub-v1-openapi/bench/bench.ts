/**
 * Deterministic micro-benchmark for the App Hub SDK and MCP dispatch path.
 *
 * Runs real SDK and MCP tool dispatches against an in-memory fetch and prints
 * the measured throughput as the last line of stdout.
 */
import { MCP_TOOLS, createClient, createMcpServer } from "../src/index";

const BASE = "https://apphub.example.test";
const ITERATIONS = 12_000;
const WARMUP = 500;

const payload = JSON.stringify({
  applications: [{ name: "projects/p/locations/global/applications/a1", state: "ACTIVE" }],
  nextPageToken: "t2",
});

const fetchImpl = (async (): Promise<Response> =>
  new Response(payload, {
    status: 200,
    headers: { "Content-Type": "application/json" },
  })) as unknown as typeof globalThis.fetch;

const parent = "projects/p/locations/global";

async function main(): Promise<void> {
  const client = createClient({ baseUrl: BASE, fetch: fetchImpl, token: "ya29.bench" });
  const server = createMcpServer(client);
  const toolCount = MCP_TOOLS.length;

  const round = async (iterations: number): Promise<void> => {
    for (let i = 0; i < iterations; i += 1) {
      const mode = i % 3;
      if (mode === 0) {
        await client.listApplications({ parent, pageSize: 10 });
      } else if (mode === 1) {
        await client.listLocations({ name: "projects/p" });
      } else {
        await server.callTool("list_applications", { parent, pageSize: 10 });
      }
    }
  };

  await round(WARMUP);

  const started = performance.now();
  await round(ITERATIONS);
  const elapsedMs = performance.now() - started;
  const opsPerSec = Math.round((ITERATIONS / elapsedMs) * 1000);

  console.log(JSON.stringify({ opsPerSec, iterations: ITERATIONS, tools: toolCount }));
}

await main();
