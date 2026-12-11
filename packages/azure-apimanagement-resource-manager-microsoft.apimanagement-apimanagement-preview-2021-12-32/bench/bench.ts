import { OrchidClient, SDK_ENDPOINTS, type FetchLike } from "../src/client";
import { createMcpServer, createMcpTools } from "../src/mcp";

const ITERATIONS = 12_000;

const GATEWAY_PARAMS = {
  subscriptionId: "d18d258f-bdba-4de1-8b51-e79d6c181d5e",
  resourceGroupName: "orchid-rg",
  serviceName: "orchid-apim",
  gatewayId: "gw-1",
};

const SERVICE_PARAMS = {
  subscriptionId: GATEWAY_PARAMS.subscriptionId,
  resourceGroupName: GATEWAY_PARAMS.resourceGroupName,
  serviceName: GATEWAY_PARAMS.serviceName,
};

const PAYLOAD = JSON.stringify({
  value: [{ name: "gw-1", properties: { description: "Orchid edge gateway" } }],
  count: 1,
});

const fetchImpl: FetchLike = async () =>
  new Response(PAYLOAD, { status: 200, headers: { "Content-Type": "application/json" } });

const client = new OrchidClient({
  fetch: fetchImpl,
  accessToken: "bench-token",
  maxRetries: 0,
  sleep: async () => undefined,
});

const tools = createMcpTools(client);
const server = createMcpServer(client);
const listTool = tools.find((tool) => tool.name === "gateway_list_by_service");
const getTool = tools.find((tool) => tool.name === "gateway_get");

if (!listTool || !getTool) {
  throw new Error("benchmark requires the gateway list and get MCP tools");
}

const start = performance.now();
let checksum = 0;

for (let index = 0; index < ITERATIONS; index += 1) {
  const mode = index % 4;
  if (mode === 0) {
    const url = client.buildUrl(SDK_ENDPOINTS[0]?.path ?? "", GATEWAY_PARAMS, {
      "api-version": "2021-12-01-preview",
    });
    checksum += url.pathname.length;
  } else if (mode === 1) {
    const result = await client.gatewayListByService(SERVICE_PARAMS);
    checksum += result.value?.length ?? 0;
  } else if (mode === 2) {
    const result = await listTool.handler(SERVICE_PARAMS);
    checksum += result.isError === undefined ? 1 : 0;
  } else {
    const result = await server.callTool("gateway_get", GATEWAY_PARAMS);
    checksum += result.content[0]?.text.length ?? 0;
  }
}

const elapsedMs = performance.now() - start;
const opsPerSec = Math.round((ITERATIONS / Math.max(elapsedMs, 0.001)) * 1000);

if (checksum === 0) {
  throw new Error("benchmark checksum was empty");
}

console.log(JSON.stringify({ opsPerSec, iterations: ITERATIONS }));
