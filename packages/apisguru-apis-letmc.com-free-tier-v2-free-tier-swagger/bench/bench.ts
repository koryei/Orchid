import { OrchidClient, type FetchLike } from "../src/client";
import { createMcpServer, createMcpTools } from "../src/mcp";

const ITERATIONS = 20_000;

function staticFetch(body: unknown): FetchLike {
  const payload = JSON.stringify(body);
  return async () =>
    new Response(payload, { status: 200, headers: { "Content-Type": "application/json" } });
}

async function run(): Promise<{ opsPerSec: number; iterations: number }> {
  const client = new OrchidClient({ fetch: staticFetch({ OID: "o1", Count: 1, Data: [] }), shortName: "acme" });
  const server = createMcpServer(client);
  const tools = createMcpTools(client);
  const areaTool = tools.find((tool) => tool.name === "get_area");
  if (!areaTool) {
    throw new Error("get_area tool missing");
  }
  const started = performance.now();
  for (let index = 0; index < ITERATIONS; index += 1) {
    await client.getCompany();
    await client.getArea("a1");
    await areaTool.handler({ areaID: "a1" });
    await server.callTool("get_company", {});
  }
  const elapsed = performance.now() - started;
  const ops = ITERATIONS * 4;
  return { opsPerSec: Math.round((ops / elapsed) * 1000), iterations: ops };
}

const metrics = await run();
console.log(JSON.stringify(metrics));
