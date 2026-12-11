/**
 * Deterministic micro-benchmark for the Remediations SDK and MCP dispatch.
 *
 * Runs at least 10,000 real dispatches against an in-process fetch double and
 * prints machine readable metrics on the last line.
 */
import { RemediationsClient, type FetchLike } from "../src/client";
import { createMcpServer } from "../src/mcp";

const ITERATIONS = 12_000;
const SUBSCRIPTION = "11111111-2222-3333-4444-555555555555";
const REMEDIATION = "storageRemediation";

const payload = JSON.stringify({ value: [{ name: REMEDIATION, properties: { provisioningState: "Succeeded" } }] });

const fetchDouble: FetchLike = async () =>
  new Response(payload, { status: 200, headers: { "Content-Type": "application/json" } });

const client = new RemediationsClient({ fetch: fetchDouble, token: "bench-token", maxRetries: 0 });
const server = createMcpServer(client);

async function bench(): Promise<number> {
  const started = performance.now();
  for (let i = 0; i < ITERATIONS; i += 1) {
    const choice = i % 4;
    if (choice === 0) {
      await client.listForSubscription(SUBSCRIPTION, { top: 1 });
    } else if (choice === 1) {
      await client.getAtSubscription(SUBSCRIPTION, REMEDIATION);
    } else if (choice === 2) {
      await client.call("Remediations_ListForResourceGroup", {
        subscriptionId: SUBSCRIPTION,
        resourceGroupName: "rg1",
      });
    } else {
      await server.callTool("remediations_get_at_resource_group", {
        subscriptionId: SUBSCRIPTION,
        resourceGroupName: "rg1",
        remediationName: REMEDIATION,
      });
    }
  }
  const elapsedMs = performance.now() - started;
  return Math.round((ITERATIONS / elapsedMs) * 1000);
}

const opsPerSec = await bench();
console.log(`iterations=${ITERATIONS}`);
console.log(JSON.stringify({ opsPerSec, iterations: ITERATIONS }));
