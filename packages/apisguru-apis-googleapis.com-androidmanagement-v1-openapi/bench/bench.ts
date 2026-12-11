import { OrchidClient, type FetchLike } from "../src/client";
import { createMcpServer } from "../src/mcp";

const ENTERPRISE = "enterprises/LC0123456";
const ITERATIONS = 20_000;

/** Deterministic in-memory transport: no sockets, no allocations beyond the response. */
const fetchImpl: FetchLike = async (input) => {
  const url = new URL(input instanceof Request ? input.url : String(input));
  const path = url.pathname;
  if (path.endsWith("/devices")) {
    return new Response(JSON.stringify({ devices: [{ name: `${ENTERPRISE}/devices/d1`, state: "ACTIVE" }] }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  }
  if (path.endsWith("/policies")) {
    return new Response(JSON.stringify({ policies: [{ name: `${ENTERPRISE}/policies/default` }] }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  }
  return new Response(JSON.stringify({ name: ENTERPRISE }), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });
};

const client = new OrchidClient({ fetch: fetchImpl, accessToken: "bench-token", maxRetries: 0 });
const server = createMcpServer(client);

async function dispatch(index: number): Promise<void> {
  if (index % 2 === 0) {
    const result = await client.devicesList(ENTERPRISE, { pageSize: 10 });
    if (result.devices?.length !== 1) {
      throw new Error("bench: unexpected SDK payload");
    }
    return;
  }
  const toolResult = await server.callTool("policies_list", { parent: ENTERPRISE });
  if (toolResult.isError) {
    throw new Error("bench: MCP dispatch failed");
  }
}

const started = Bun.nanoseconds();
for (let index = 0; index < ITERATIONS; index += 1) {
  await dispatch(index);
}
const elapsedNs = Bun.nanoseconds() - started;
const elapsedSeconds = elapsedNs / 1_000_000_000;
const opsPerSec = Math.round(ITERATIONS / elapsedSeconds);

console.log(JSON.stringify({ opsPerSec, iterations: ITERATIONS }));
