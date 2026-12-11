import { MCP_TOOLS, createMcpServer } from "../src/mcp";
import { OrchidClient, buildEndpointIndex, expandPath, type FetchLike } from "../src/client";

const ITERATIONS = 12_000;

const fetch: FetchLike = async () =>
  new Response(JSON.stringify({ id: "N_1", name: "Main Office" }), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });

const client = new OrchidClient({ fetch, apiKey: "bench-key" });
const server = createMcpServer(client);

const toolByName = new Map(MCP_TOOLS.map((tool) => [tool.name, tool]));
const getOrganizations = toolByName.get("get_organizations");
const getNetwork = toolByName.get("get_network");
const updateNetwork = toolByName.get("update_network");

if (!getOrganizations || !getNetwork || !updateNetwork) {
  throw new Error("bench requires the get_organizations, get_network and update_network tools");
}

const dispatches = [
  { tool: getOrganizations, input: {} },
  { tool: getNetwork, input: { networkId: "N_1" } },
  { tool: updateNetwork, input: { networkId: "N_1", body: { name: "Main Office" } } },
] as const;

const index = buildEndpointIndex();
const template = "/networks/{networkId}/ssids/{number}";

async function iterate(step: number): Promise<void> {
  const dispatch = dispatches[step % dispatches.length] ?? dispatches[0];
  await dispatch.tool.handler(dispatch.input);
  expandPath(template, { networkId: "N_1", number: step % 16 });
  if (index.size === 0) {
    throw new Error("endpoint index must not be empty");
  }
  await server.callTool("get_organizations", {});
}

const started = performance.now();
for (let step = 0; step < ITERATIONS; step += 1) {
  await iterate(step);
}
const elapsedMs = Math.max(performance.now() - started, 0.001);
const opsPerSec = Math.round((ITERATIONS / elapsedMs) * 1000);

console.log(JSON.stringify({ opsPerSec, iterations: ITERATIONS }));
