/**
 * Deterministic micro-benchmark for the Azure MySQL SDK and MCP dispatcher.
 *
 * Every iteration performs a real end-to-end dispatch: URL building, path
 * template filling, header construction, a stateful mock HTTP round trip and
 * JSON parsing through both the typed SDK method and an MCP tool handler.
 * The last line printed is the machine-readable metric line.
 */
import { MySqlClient, type FetchLike } from "../src/client";
import { createMcpServer } from "../src/mcp";

const SUB = "ffffffff-ffff-ffff-ffff-ffffffffffff";
const RG = "benchrg";
const SRV = "benchsvc";
const PAYLOAD = JSON.stringify({
  value: [
    {
      id: `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.DBforMySQL/servers/${SRV}`,
      name: SRV,
      type: "Microsoft.DBforMySQL/servers",
      location: "westus",
      properties: { version: "5.7", sslEnforcement: "Enabled", userVisibleState: "Ready" },
    },
  ],
});

const fetchImpl: FetchLike = async () => new Response(PAYLOAD, { status: 200 });

const client = new MySqlClient({ fetch: fetchImpl, token: "bench-token", maxRetries: 0 });
const server = createMcpServer(client);

const ITERATIONS = 10_000;

async function run(): Promise<number> {
  const started = performance.now();
  for (let i = 0; i < ITERATIONS; i += 1) {
    await client.getServer(SUB, RG, SRV);
    await client.listDatabases(SUB, RG, SRV);
    if (i % 2 === 0) {
      await server.callTool("get_server", { subscriptionId: SUB, resourceGroupName: RG, serverName: SRV });
    }
  }
  const elapsedMs = performance.now() - started;
  const dispatches = ITERATIONS * 2 + Math.ceil(ITERATIONS / 2);
  return (dispatches / elapsedMs) * 1000;
}

const opsPerSec = await run();
console.log(
  JSON.stringify({
    opsPerSec: Math.round(opsPerSec),
    iterations: ITERATIONS * 2 + Math.ceil(ITERATIONS / 2),
  })
);
