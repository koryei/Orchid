/**
 * Deterministic micro-benchmark of the SDK and MCP dispatch path.
 *
 * Each iteration performs one full SDK request (URL building, header
 * hardening, transport, JSON parsing and deep sanitising) against an
 * in-memory transport, plus one semantic MCP tool call that validates its Zod
 * schema and invokes the same operation. The last printed line is the JSON
 * contract consumed by the acceptance gate:
 *
 *   {"opsPerSec": N, "iterations": M}
 */
import { SecurityCenterClient, type FetchLike } from "../src/client";
import { createMcpTools } from "../src/mcp";

const SUBSCRIPTION = "11111111-2222-3333-4444-555555555555";
const LOCATION = "centralus";
const RG = "myRg1";
const PAYLOAD = JSON.stringify({
  value: [
    { id: "/subscriptions/s/resourceGroups/rg1", name: "alert-1", properties: { state: "Active", confidenceScore: 8 } },
    { id: "/subscriptions/s/resourceGroups/rg1", name: "alert-2", properties: { state: "Dismissed", confidenceScore: 3 } },
  ],
  nextLink: "https://management.azure.com/next",
});

/** In-memory transport: no sockets, no timers, identical work per call. */
const fetchFn: FetchLike = () =>
  Promise.resolve(
    new Response(PAYLOAD, { status: 200, headers: { "Content-Type": "application/json" } })
  );

const client = new SecurityCenterClient({ fetch: fetchFn, token: "bench-token", maxRetries: 0 });
const tools = createMcpTools(client);
const locationsGet = tools.find((tool) => tool.name === "locations_get");
const jitCreate = tools.find((tool) => tool.name === "jit_network_access_policies_create_or_update");
if (locationsGet === undefined || jitCreate === undefined) {
  throw new Error("benchmark requires the locations_get and jit create tools");
}

const JIT_BODY = { properties: { virtualMachines: [{ id: "vm1", ports: [] }] } };

/** Iterations of warm-up work before the measured run. */
const WARMUP = 200;
/** Measured iterations (the gate requires at least 10000). */
const ITERATIONS = 12_000;

async function once(): Promise<void> {
  await client.alertsList(SUBSCRIPTION, { filter: "state eq 'Active'", select: "name" });
  await locationsGet?.handler({ subscriptionId: SUBSCRIPTION, ascLocation: LOCATION });
  await jitCreate?.handler({
    subscriptionId: SUBSCRIPTION,
    resourceGroupName: RG,
    ascLocation: LOCATION,
    jitNetworkAccessPolicyName: "default",
    body: JIT_BODY,
  });
}

async function run(): Promise<void> {
  for (let i = 0; i < WARMUP; i += 1) {
    await once();
  }
  const started = performance.now();
  for (let i = 0; i < ITERATIONS; i += 1) {
    await once();
  }
  const elapsedMs = performance.now() - started;
  const opsPerSec = Math.round((ITERATIONS / elapsedMs) * 1000);
  console.log(JSON.stringify({ opsPerSec, iterations: ITERATIONS, elapsedMs: Number(elapsedMs.toFixed(1)) }));
}

await run();
