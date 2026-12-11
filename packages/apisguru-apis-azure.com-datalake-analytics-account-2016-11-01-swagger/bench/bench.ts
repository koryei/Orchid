import { DataLakeAnalyticsClient, type FetchLike } from "../src/client";
import { createMcpServer } from "../src/mcp";

const ITERATIONS = 10_000;

const response = new Response(JSON.stringify({ value: [{ name: "op" }] }), {
  status: 200,
  headers: { "Content-Type": "application/json" },
});

const fetchImpl: FetchLike = async () => response.clone();

const client = new DataLakeAnalyticsClient({ fetch: fetchImpl, maxRetries: 0 });
const server = createMcpServer(client);

const mcpInput = {
  subscriptionId: "34adfa4f-cedf-4dc0-ba29-b6d1a69ab345",
  resourceGroupName: "contosorg",
  accountName: "contosoadla",
};

async function bench(): Promise<void> {
  for (let i = 0; i < 200; i += 1) {
    await client.listOperations();
    await server.callTool("accounts_get", mcpInput);
  }

  const started = performance.now();
  for (let i = 0; i < ITERATIONS; i += 1) {
    await client.listOperations();
    await server.callTool("accounts_get", mcpInput);
  }
  const elapsedMs = performance.now() - started;
  const ops = ITERATIONS * 2;
  const opsPerSec = Math.round((ops / elapsedMs) * 1000);

  console.log(JSON.stringify({ opsPerSec, iterations: ops }));
}

await bench();
