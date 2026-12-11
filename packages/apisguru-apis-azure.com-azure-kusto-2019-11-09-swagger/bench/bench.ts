import { OrchidClient, type FetchLike } from "../src/client";
import { createMcpServer, createMcpTools } from "../src/mcp";

const ITERATIONS = 10_000;
const SUB = "12345678-1234-1234-1234-123456789098";
const scope = { subscriptionId: SUB, resourceGroupName: "rg", clusterName: "cluster" };

const payload = JSON.stringify({ value: [{ id: "sub/cluster", name: "cluster", location: "westus" }] });

const fastFetch: FetchLike = async () =>
  new Response(payload, { status: 200, headers: { "Content-Type": "application/json" } });

const client = new OrchidClient({ fetch: fastFetch, apiVersion: "2019-11-09" });
const tools = createMcpTools(client);
const server = createMcpServer(client);
const getTool = tools.find((entry) => entry.name === "clusters_get");
if (!getTool) {
  throw new Error("clusters_get tool missing");
}

async function dispatch(index: number): Promise<void> {
  switch (index % 6) {
    case 0:
      await client.clustersGet(scope);
      break;
    case 1:
      await client.clustersList({ subscriptionId: SUB });
      break;
    case 2:
      await getTool.handler(scope);
      break;
    case 3:
      await server.callTool("operations_list", {});
      break;
    case 4:
      await client.buildUrl("/providers/Microsoft.Kusto/operations");
      break;
    default:
      await client.databasesGet({ ...scope, databaseName: "db" });
      break;
  }
}

const started = performance.now();
for (let index = 0; index < ITERATIONS; index += 1) {
  await dispatch(index);
}
const elapsedMs = performance.now() - started;
const opsPerSec = Math.round((ITERATIONS / elapsedMs) * 1000);

console.log(JSON.stringify({ opsPerSec, iterations: ITERATIONS }));
