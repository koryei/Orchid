import { OrchidClient, type FetchLike } from "../src/client";
import { createMcpServer, createMcpTools } from "../src/mcp";

const ITERATIONS = 12_000;

const payload = JSON.stringify({ scriptId: "bench-script", title: "bench", versionNumber: 3 });

const fastFetch: FetchLike = async () =>
  new Response(payload, { status: 200, headers: { "Content-Type": "application/json" } });

const client = new OrchidClient({ fetch: fastFetch, accessToken: "bench-token", maxRetries: 0 });
const tools = createMcpTools(client);
const server = createMcpServer(client);

const viaTool = tools.find((tool) => tool.name === "script_projects_deployments_list");

async function run(): Promise<number> {
  let completed = 0;
  for (let index = 0; index < ITERATIONS; index += 1) {
    if (index % 4 === 0) {
      await client.getProject({ scriptId: "bench-script" });
    } else if (index % 4 === 1) {
      await client.listDeployments({ scriptId: "bench-script", pageSize: 10 });
    } else if (index % 4 === 2) {
      await server.callTool("script_projects_get", { scriptId: "bench-script" });
    } else if (viaTool !== undefined) {
      await viaTool.handler({ scriptId: "bench-script" });
    }
    completed += 1;
  }
  return completed;
}

const started = performance.now();
const iterations = await run();
const elapsedMs = performance.now() - started;
const opsPerSec = Math.round((iterations / Math.max(elapsedMs, 0.001)) * 1000);

process.stdout.write(JSON.stringify({ opsPerSec, iterations }) + "\n");
