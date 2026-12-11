/**
 * Deterministic dispatch benchmark for the Application Gateway SDK + MCP server.
 *
 * Every iteration performs a real SDK dispatch (URL build, header assembly,
 * JSON parse, retry bookkeeping) against an in-process fetch stub plus a real
 * MCP tool dispatch (Zod validation + handler + result serialization).
 */
import { OrchidClient, SDK_ENDPOINTS } from "../src/client";
import { createMcpServer } from "../src/mcp";
import type { FetchLike } from "../src/client";

const ITERATIONS = 12_000;
const SUBSCRIPTION = "72f988bf-86f1-41af-91ab-2d7cd0dddd4";
const PAYLOAD = {
  id: "gateway",
  location: "southcentralus",
  name: "appgw",
  properties: { operationalState: "Running", provisioningState: "Succeeded" },
};
const BODY = JSON.stringify(PAYLOAD);

const fetchStub: FetchLike = async () =>
  new Response(BODY, { status: 200, headers: { "Content-Type": "application/json" } });

const client = new OrchidClient({ fetch: fetchStub, accessToken: "bench-token", maxRetries: 0 });
const server = createMcpServer(client);
const toolNames = server.tools.map((tool) => tool.name);
const TOOL_INPUT = {
  subscriptionId: SUBSCRIPTION,
  resourceGroupName: "rg1",
  applicationGatewayName: "appgw",
};

let sink = 0;

async function run(): Promise<void> {
  const started = performance.now();
  for (let i = 0; i < ITERATIONS; i += 1) {
    const endpoint = SDK_ENDPOINTS[i % SDK_ENDPOINTS.length];
    const url = client.buildUrl(endpoint?.path ?? "", { "api-version": "2019-02-01" });
    sink += url.pathname.length;

    const gateway = await client.get({
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: "rg1",
      applicationGatewayName: "appgw",
    });
    sink += gateway.name?.length ?? 0;

    const toolName = toolNames[i % toolNames.length] ?? "";
    const result = await server.callTool(toolName, TOOL_INPUT);
    sink += result.content[0]?.text.length ?? 0;
  }
  const seconds = (performance.now() - started) / 1000;
  const reports = ITERATIONS * 3;
  const opsPerSec = Math.round(reports / seconds);
  console.log(JSON.stringify({ opsPerSec, iterations: ITERATIONS, sink }));
}

await run();
