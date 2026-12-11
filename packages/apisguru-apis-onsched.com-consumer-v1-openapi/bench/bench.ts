/**
 * Deterministic micro-benchmark for the OnSched Consumer SDK + MCP dispatch.
 *
 * Runs a fixed number of real SDK and MCP dispatch iterations against an
 * in-memory mock HTTP transport and prints a single JSON metrics line:
 * `{"opsPerSec": number, "iterations": number}`.
 */
import { OrchidClient, type FetchLike } from "../src/client";
import { createMcpServer } from "../src/mcp";

const ITERATIONS = 20_000;

const PAYLOAD = JSON.stringify({
  count: 1,
  total: 1,
  hasMore: false,
  object: "appointment",
  data: [{ id: "appt-1", status: "IN", startDateTime: "2024-05-01T09:00:00-05:00" }],
});

const mockFetch: FetchLike = async () =>
  new Response(PAYLOAD, { status: 200, headers: { "Content-Type": "application/json" } });

async function dispatch(client: OrchidClient, mcp: ReturnType<typeof createMcpServer>, index: number): Promise<void> {
  switch (index % 6) {
    case 0:
      await client.listAppointments({ limit: 10, offset: index % 100 });
      return;
    case 1:
      await client.getAvailability("42", "2024-05-01", "2024-05-07", { duration: 30 });
      return;
    case 2:
      await client.getCustomer("customer-1");
      return;
    case 3:
      await mcp.callTool("list_services", { locationId: "loc-1", limit: 10 });
      return;
    case 4:
      await mcp.callTool("get_service", { id: 7 });
      return;
    default:
      await mcp.callTool("list_countries", {});
  }
}

async function main(): Promise<void> {
  const client = new OrchidClient({ fetch: mockFetch, accessToken: "bench-token", maxRetries: 0 });
  const mcp = createMcpServer(client);

  for (let warmup = 0; warmup < 200; warmup += 1) {
    await dispatch(client, mcp, warmup);
  }

  const started = performance.now();
  for (let index = 0; index < ITERATIONS; index += 1) {
    await dispatch(client, mcp, index);
  }
  const elapsedMs = performance.now() - started;
  const opsPerSec = Math.round((ITERATIONS / Math.max(elapsedMs, 0.001)) * 1000);

  console.log(JSON.stringify({ opsPerSec, iterations: ITERATIONS }));
}

await main();
