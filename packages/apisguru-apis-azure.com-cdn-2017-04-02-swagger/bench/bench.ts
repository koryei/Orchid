/**
 * Deterministic micro-benchmark for the Azure CDN SDK and MCP dispatch layer.
 *
 * Runs warm-up iterations first, then times `iterations` real SDK/MCP dispatch
 * cycles against an in-memory mock transport and prints
 * `{"opsPerSec": number, "iterations": number}` on the last line.
 */
import { OrchidClient, type FetchLike } from "../src/client";
import { createMcpServer } from "../src/mcp";

const WARMUP = 500;
const ITERATIONS = 12_000;

const PROFILE = {
  id: "/subscriptions/sub/providers/Microsoft.Cdn/profiles/p",
  location: "WestCentralUs",
  name: "p",
  properties: { provisioningState: "Succeeded", resourceState: "Active" },
  sku: { name: "Standard_Verizon" },
  type: "Microsoft.Cdn/profiles",
};

const ENDPOINT = {
  id: "/subscriptions/sub/providers/Microsoft.Cdn/profiles/p/endpoints/e",
  location: "CentralUs",
  name: "e",
  properties: {
    hostName: "e.azureedge.net",
    origins: [{ name: "origin", properties: { hostName: "origin.example.test", httpPort: 80, httpsPort: 443 } }],
    provisioningState: "Succeeded",
    resourceState: "Running",
  },
  type: "Microsoft.Cdn/profiles/endpoints",
};

const payload = JSON.stringify(PROFILE);
const endpointPayload = JSON.stringify(ENDPOINT);

const fetchImpl: FetchLike = async (input) => {
  const url = new URL(input instanceof Request ? input.url : String(input));
  if (url.pathname.includes("/endpoints/")) {
    return new Response(endpointPayload, { status: 200, headers: { "Content-Type": "application/json" } });
  }
  return new Response(payload, { status: 200, headers: { "Content-Type": "application/json" } });
};

const client = new OrchidClient({ fetch: fetchImpl, accessToken: "bench-token", maxRetries: 0 });
const server = createMcpServer(client);

const nested = { subscriptionId: "sub", resourceGroupName: "RG", profileName: "p", endpointName: "e" };

async function dispatch(index: number): Promise<void> {
  if (index % 2 === 0) {
    await client.profilesGet(nested);
    return;
  }
  await server.callTool("endpoints_get", nested);
}

async function run(count: number): Promise<void> {
  for (let index = 0; index < count; index += 1) {
    await dispatch(index);
  }
}

await run(WARMUP);

const started = performance.now();
await run(ITERATIONS);
const elapsedMs = performance.now() - started;
const opsPerSec = Math.round((ITERATIONS / elapsedMs) * 1000);

console.log(JSON.stringify({ opsPerSec, iterations: ITERATIONS }));
