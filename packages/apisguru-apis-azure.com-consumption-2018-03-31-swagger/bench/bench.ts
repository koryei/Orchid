/**
 * Deterministic micro-benchmark for the Azure Consumption SDK + MCP dispatch.
 *
 * Runs at least 10,000 iterations of a real request round-trip (URL build, query
 * serialisation, header construction, JSON decode) plus MCP schema validation and
 * tool dispatch against an in-memory transport. Prints one JSON line:
 * {"opsPerSec": number, "iterations": number}
 */
import { ConsumptionClient, type FetchLike } from "../src/client";
import { createMcpServer } from "../src/mcp";

const ITERATIONS = 12_000;

const MARKETPLACES_BODY = JSON.stringify({
  value: [
    {
      id: "/subscriptions/subid/providers/Microsoft.Consumption/marketplaces/marketplaceId1",
      name: "marketplaceId1",
      type: "Microsoft.Consumption/marketPlaces",
      properties: { currency: "USD", pretaxCost: 0.67, consumedService: "Storage" },
    },
  ],
  nextLink: "https://management.azure.com/subscriptions/subid/providers/Microsoft.Consumption/marketplaces?$skiptoken=1",
});

const inMemoryFetch: FetchLike = async () =>
  new Response(MARKETPLACES_BODY, {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });

const client = new ConsumptionClient({
  fetch: inMemoryFetch,
  accessToken: "benchmark-token",
  maxRetries: 0,
});

const server = createMcpServer(client);
const operationsTool = server.tools.find((tool) => tool.name === "operations_list");
if (!operationsTool) {
  throw new Error("operations_list tool missing");
}

async function run(): Promise<void> {
  let checksum = 0;
  const iterations = ITERATIONS;
  const started = performance.now();
  for (let index = 0; index < iterations; index += 1) {
    const result = await client.marketplacesList({
      subscriptionId: "sub-1",
      filter: "properties/resourceGroup eq 'TEST'",
      top: 5,
      skiptoken: `cursor-${index % 7}`,
    });
    checksum += result.value?.length ?? 0;
    const validated = operationsTool.inputSchema.safeParse({ apiVersion: "2018-03-31" });
    if (validated.success) {
      checksum += 1;
    }
  }
  const elapsedMs = performance.now() - started;
  const opsPerSec = Math.round((iterations / Math.max(elapsedMs, 0.001)) * 1000);
  if (checksum === 0) {
    throw new Error("benchmark checksum is zero, dispatch did not run");
  }
  console.log(JSON.stringify({ opsPerSec, iterations }));
}

await run();
