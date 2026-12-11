import { OrchidClient, type FetchLike } from "../src/client";
import { createMcpServer } from "../src/mcp";

const SUB = "00000000-0000-0000-0000-000000000000";
const ITERATIONS = 10_000;

const payload = JSON.stringify({ value: [{ location: "westus", name: "order1" }] });

const fetchImpl: FetchLike = async () =>
  new Response(payload, { status: 200, headers: { "Content-Type": "application/json" } });

const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
const server = createMcpServer(client);

let dispatched = 0;

const started = performance.now();
for (let index = 0; index < ITERATIONS; index += 1) {
  if (index % 2 === 0) {
    const result = await client.list(SUB);
    if (result.value.length !== 1) {
      throw new Error("unexpected SDK result");
    }
  } else {
    const result = await server.callTool("app_service_certificate_orders_get", {
      resourceGroupName: "rg",
      certificateOrderName: "order1",
      subscriptionId: SUB,
    });
    if (result.isError !== undefined) {
      throw new Error("unexpected MCP error");
    }
  }
  dispatched += 1;
}
const elapsedMs = performance.now() - started;
const opsPerSec = Math.round((dispatched / elapsedMs) * 1000);

console.log(JSON.stringify({ opsPerSec, iterations: dispatched }));
