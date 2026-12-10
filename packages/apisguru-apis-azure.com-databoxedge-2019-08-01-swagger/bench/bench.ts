import { OrchidClient, type ClientOptions, type FetchLike } from "../src/client";
import { createMcpServer } from "../src/mcp";

const SUBSCRIPTION = "11111111-2222-3333-4444-555555555555";
const GROUP = "rg-bench";
const DEVICE = "benchdevice";

const payload = JSON.stringify({ name: DEVICE, location: "westus", type: "Microsoft.DataBoxEdge/dataBoxEdgeDevices" });

const fetchImpl: FetchLike = async () =>
  new Response(payload, { status: 200, headers: { "Content-Type": "application/json" } });

function makeClient(overrides: Partial<ClientOptions> = {}): OrchidClient {
  return new OrchidClient({
    fetch: fetchImpl,
    subscriptionId: SUBSCRIPTION,
    resourceGroupName: GROUP,
    maxRetries: 0,
    ...overrides,
  });
}

const client = makeClient();
const server = createMcpServer(makeClient());

/** One iteration = one SDK dispatch + one MCP tool dispatch. */
async function iteration(): Promise<void> {
  const device = await client.devicesGet({ deviceName: DEVICE });
  if (device.name !== DEVICE) {
    throw new Error("unexpected SDK payload");
  }
  const result = await server.callTool("devices_get", { deviceName: DEVICE });
  if (result.isError === true) {
    throw new Error("unexpected MCP tool error");
  }
}

const ITERATIONS = 12_000;

// Warm-up keeps the measured loop honest without skewing the reported count.
for (let index = 0; index < 200; index += 1) {
  await iteration();
}

const started = performance.now();
for (let index = 0; index < ITERATIONS; index += 1) {
  await iteration();
}
const elapsedMs = performance.now() - started;

const opsPerSec = elapsedMs > 0 ? Math.round((ITERATIONS * 1000) / elapsedMs) : ITERATIONS * 1000;

console.log(JSON.stringify({ opsPerSec, iterations: ITERATIONS }));
