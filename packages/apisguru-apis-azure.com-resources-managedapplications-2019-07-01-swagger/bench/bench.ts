/**
 * Deterministic micro-benchmark over the real SDK and MCP dispatch paths.
 *
 * Each iteration performs one SDK request and one MCP tool call against an
 * in-memory transport, so the measurement covers URL building, header
 * hardening, Zod validation and response decoding. The last line is JSON:
 * {"opsPerSec": number, "iterations": number}
 */
import { OrchidClient, type Application, type FetchLike } from "../src/client";
import { createMcpServer } from "../src/mcp";

const ITERATIONS = 10_000;

const APP: Application = {
  id: "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.Solutions/applications/myApp",
  kind: "ServiceCatalog",
  name: "myApp",
  properties: { provisioningState: "Created" },
};

const BODY = JSON.stringify(APP);

const transport: FetchLike = async () =>
  new Response(BODY, { status: 200, headers: { "Content-Type": "application/json" } });

const client = new OrchidClient({ fetch: transport, accessToken: "bench-token" });
const server = createMcpServer(client);

const params = { subscriptionId: "sub", resourceGroupName: "rg", applicationName: "myApp" };

async function runIteration(): Promise<void> {
  const app = await client.applicationsGet(params);
  if (app.name !== "myApp") {
    throw new Error("benchmark SDK dispatch returned an unexpected payload");
  }
  const result = await server.callTool("applications_get", params);
  if (result.isError === true) {
    throw new Error("benchmark MCP dispatch returned an error result");
  }
}

// Warm up so JIT compilation does not distort the measured window.
for (let i = 0; i < 100; i += 1) {
  await runIteration();
}

const started = performance.now();
for (let i = 0; i < ITERATIONS; i += 1) {
  await runIteration();
}
const elapsedMs = performance.now() - started;

const opsPerSec = Math.round((ITERATIONS / elapsedMs) * 1000);
console.log(JSON.stringify({ opsPerSec, iterations: ITERATIONS }));
