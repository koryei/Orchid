import { OrchidClient, fillPath } from "../src/client";
import { MCP_TOOLS } from "../src/mcp";
import { ALL_ENDPOINTS } from "../src/endpoints/index";

const iterations = 200_000;
const client = new OrchidClient({ baseUrl: "https://sandbox.gerermesaffaires.com/api/v1", token: "bench" });
const template = "/spaces/{spaceId}/folders/{id}/documents/{documentId}";
const params = { spaceId: "P156HUFHA476", id: "T15646IFHA476", documentId: "PJOFJAFA8Y" };

const started = performance.now();
for (let i = 0; i < iterations; i += 1) {
  fillPath(template, params);
  client.buildUrl("/spaces", { Name: "Dupond", Range: "10-19" });
}
const elapsedMs = performance.now() - started;
const opsPerSec = Math.round((iterations / elapsedMs) * 1000);

console.log(
  JSON.stringify({
    opsPerSec,
    iterations,
    endpoints: ALL_ENDPOINTS.length,
    mcpTools: MCP_TOOLS.length,
  })
);
