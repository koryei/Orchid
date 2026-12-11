import { OrchidClient, type FetchLike } from "../src/client";
import { createMcpServer } from "../src/mcp";

const ORDER_ID = "276e7ae4-84d0-4da6-ab4b-d6b94f3557da";
const RESERVATION_ID = "6ef59113-3482-40da-8d79-787f823e34bc";
const ITERATIONS = 12_000;

const payload = JSON.stringify({
  etag: 1,
  id: `/providers/microsoft.capacity/reservationOrders/${ORDER_ID}`,
  name: ORDER_ID,
  properties: { billingPlan: "Monthly", provisioningState: "Succeeded", term: "P1Y" },
  type: "Microsoft.Capacity/reservationOrders",
});

const fastFetch: FetchLike = async () =>
  new Response(payload, { status: 200, headers: { "Content-Type": "application/json" } });

const client = new OrchidClient({ fetch: fastFetch, accessToken: "bench-token" });
const server = createMcpServer(client);

const sdkDispatches: (() => Promise<unknown>)[] = [
  () => client.operationList(),
  () => client.reservationOrderList(),
  () => client.reservationOrderGet({ reservationOrderId: ORDER_ID }),
  () => client.reservationList({ reservationOrderId: ORDER_ID }),
  () => client.reservationGet({ reservationOrderId: ORDER_ID, reservationId: RESERVATION_ID }),
  () => client.reservationUpdate({ properties: { appliedScopeType: "Shared" } }, { reservationOrderId: ORDER_ID, reservationId: RESERVATION_ID }),
  () => client.reservationListRevisions({ reservationOrderId: ORDER_ID, reservationId: RESERVATION_ID }),
  () => client.getCatalog({ subscriptionId: "sub", reservedResourceType: "VirtualMachines", location: "eastus" }),
];

const mcpDispatches: (() => Promise<unknown>)[] = [
  () => server.callTool("operation_list", {}),
  () => server.callTool("reservation_order_get", { reservationOrderId: ORDER_ID }),
  () => server.callTool("reservation_get", { reservationOrderId: ORDER_ID, reservationId: RESERVATION_ID }),
  () => server.callTool("get_catalog", { subscriptionId: "sub", reservedResourceType: "VirtualMachines" }),
];

async function run(): Promise<void> {
  const dispatches = [...sdkDispatches, ...mcpDispatches];
  for (let warmup = 0; warmup < 200; warmup += 1) {
    await dispatches[warmup % dispatches.length]?.();
  }

  const started = performance.now();
  for (let index = 0; index < ITERATIONS; index += 1) {
    await dispatches[index % dispatches.length]?.();
  }
  const elapsedMs = performance.now() - started;
  const opsPerSec = Math.round((ITERATIONS / Math.max(elapsedMs, 0.001)) * 1000);

  console.log(
    `dispatched ${ITERATIONS} SDK/MCP calls over ${dispatches.length} operations in ${elapsedMs.toFixed(1)}ms`
  );
  console.log(JSON.stringify({ opsPerSec, iterations: ITERATIONS }));
}

await run();
