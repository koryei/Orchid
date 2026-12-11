import { OrchidClient, type FetchLike } from "../src/client";
import { createMcpTools } from "../src/mcp";

const LOOPS = 4_000;

const payload = JSON.stringify({ counter: 42 });
const fetchImpl: FetchLike = async () =>
  new Response(payload, { status: 200, headers: { "Content-Type": "application/json" } });

const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
const tools = createMcpTools(client);
const counterTool = tools.find((entry) => entry.name === "get_services_counter");
const serviceTool = tools.find((entry) => entry.name === "get_service");

if (!counterTool || !serviceTool) {
  throw new Error("benchmark requires the counter and service MCP tools");
}

let iterations = 0;
const started = performance.now();
for (let i = 0; i < LOOPS; i += 1) {
  await client.getServicesCounter();
  iterations += 1;
  await counterTool.handler({});
  iterations += 1;
  await serviceTool.handler({ id: `svc-${i % 97}` });
  iterations += 1;
}
const elapsedMs = Math.max(performance.now() - started, 0.001);
const opsPerSec = Math.round((iterations / elapsedMs) * 1000);

console.log(JSON.stringify({ opsPerSec, iterations }));
