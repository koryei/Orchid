/**
 * Deterministic micro-benchmark: real SDK dispatch and MCP tool dispatch over an
 * in-memory fetch, printing `{"opsPerSec": N, "iterations": M}` as the last line.
 */
import { OrchidClient, type FetchLike } from "../src/client";
import { createMcpServer, createMcpTools } from "../src/mcp";

const ITERATIONS = 10_000;
const ORDER = { name: "order", location: "westus", properties: { provisioningState: "Succeeded" } };
const COLLECTION = { value: [ORDER] };

const fetchImpl: FetchLike = async (input) => {
  const url = new URL(input instanceof Request ? input.url : String(input));
  const body = url.pathname.endsWith("/certificateOrders") ? COLLECTION : ORDER;
  return new Response(JSON.stringify(body), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });
};

const client = new OrchidClient({ fetch: fetchImpl, accessToken: "bench-token" });
const tools = createMcpTools(client);
const server = createMcpServer(client);
const getTool = tools.find((tool) => tool.name === "certificate_orders_get");
if (!getTool) {
  throw new Error("certificate_orders_get tool missing");
}

const POSITION = { subscriptionId: "sub", resourceGroupName: "rg", certificateOrderName: "order" };

async function dispatch(index: number): Promise<void> {
  if (index % 3 === 0) {
    await client.getOrder(POSITION);
  } else if (index % 3 === 1) {
    await getTool.handler(POSITION);
  } else {
    await server.callTool("certificate_orders_list", { subscriptionId: "sub" });
  }
}

const started = performance.now();
for (let index = 0; index < ITERATIONS; index += 1) {
  await dispatch(index);
}
const elapsedMs = performance.now() - started;
const opsPerSec = Math.round((ITERATIONS / elapsedMs) * 1000);

console.log(JSON.stringify({ opsPerSec, iterations: ITERATIONS }));
