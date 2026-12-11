import { OrchidClient } from "../src/client";
import { createMcpServer } from "../src/mcp";

const SUB_ID = "00000000-0000-0000-0000-000000000000";
const RESOURCE_GROUP = "Sample-WestUSResourceGroup";
const SITE_NAME = "SampleApp";
const CATEGORY = "availability";
const DETECTOR = "runtimeavailability";
const ROUNDS = 5_000;

const client = new OrchidClient({
  fetch: async () => new Response(JSON.stringify({ value: [{ name: "availability" }] }), { status: 200 }),
  subscriptionId: SUB_ID,
  resourceGroupName: RESOURCE_GROUP,
});
const server = createMcpServer(client);
const toolInput = {
  subscriptionId: SUB_ID,
  resourceGroupName: RESOURCE_GROUP,
  siteName: SITE_NAME,
  diagnosticCategory: CATEGORY,
  detectorName: DETECTOR,
};

async function run(): Promise<void> {
  let dispatched = 0;
  const start = performance.now();
  for (let round = 0; round < ROUNDS; round += 1) {
    await client.getSiteDetector({ siteName: SITE_NAME, diagnosticCategory: CATEGORY, detectorName: DETECTOR });
    await server.callTool("get_site_detector", toolInput);
    dispatched += 2;
  }
  const elapsedMs = performance.now() - start;
  const opsPerSec = Math.round((dispatched / elapsedMs) * 1000);
  console.log(JSON.stringify({ opsPerSec, iterations: dispatched }));
}

await run();
