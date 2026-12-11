/**
 * Deterministic micro-benchmark for the Event Hub SDK and MCP dispatch paths.
 *
 * Every iteration dispatches one SDK call and one MCP tool handler against an
 * in-memory fetch stub, so the number measures real dispatch work: path
 * filling, header assembly, JSON decode and Zod validation.
 *
 * Prints, as its last line: {"opsPerSec": number, "iterations": number}
 */
import { EventHubClient, type FetchLike } from "../src/client";
import { createMcpTools } from "../src/mcp";

const ITERATIONS = 12_000;
const SUBSCRIPTION = "11111111-2222-3333-4444-555555555555";
const RESOURCE_GROUP = "bench-rg";
const NAMESPACE = "bench-Namespace-1";
const IP_RULE = "bench-IPFilterRules-1";
const VNET_RULE = "bench-VirtualNetworkRules-1";
const CLUSTER = "benchCluster";

const PAYLOAD = JSON.stringify({
  value: [{ id: "id", name: NAMESPACE, properties: { provisioningState: "Created" } }],
  nextLink: "https://management.azure.com/subscriptions/next",
});

/** In-memory fetch stub: no sockets, no timers, a fixed JSON body. */
const fetchStub: FetchLike = async () =>
  new Response(PAYLOAD, { status: 200, headers: { "Content-Type": "application/json" } });

const client = new EventHubClient({ fetch: fetchStub, token: "bench-token" });
const toolByName = new Map(createMcpTools(client).map((tool) => [tool.name, tool] as const));

function tool(name: string, input: Record<string, unknown>): Promise<unknown> {
  const entry = toolByName.get(name);
  if (entry === undefined) {
    throw new Error(`Missing benchmark tool: ${name}`);
  }
  return entry.handler(input);
}

const NAMESPACE_INPUT = {
  subscriptionId: SUBSCRIPTION,
  resourceGroupName: RESOURCE_GROUP,
  namespaceName: NAMESPACE,
};

const SDK_CALLS: ReadonlyArray<() => Promise<unknown>> = [
  () => client.operationsList(),
  () => client.namespacesList(SUBSCRIPTION),
  () => client.namespacesGet(SUBSCRIPTION, RESOURCE_GROUP, NAMESPACE),
  () => client.namespacesListByResourceGroup(SUBSCRIPTION, RESOURCE_GROUP),
  () => client.clustersGet(SUBSCRIPTION, RESOURCE_GROUP, CLUSTER),
  () => client.clustersListNamespaces(SUBSCRIPTION, RESOURCE_GROUP, CLUSTER),
  () => client.configurationGet(SUBSCRIPTION, RESOURCE_GROUP, CLUSTER),
  () => client.namespacesListIpFilterRules(SUBSCRIPTION, RESOURCE_GROUP, NAMESPACE),
  () => client.namespacesGetIpFilterRule(SUBSCRIPTION, RESOURCE_GROUP, NAMESPACE, IP_RULE),
  () => client.namespacesListVirtualNetworkRules(SUBSCRIPTION, RESOURCE_GROUP, NAMESPACE),
  () => client.namespacesGetVirtualNetworkRule(SUBSCRIPTION, RESOURCE_GROUP, NAMESPACE, VNET_RULE),
  () => client.namespacesGetNetworkRuleSet(SUBSCRIPTION, RESOURCE_GROUP, NAMESPACE),
  () => client.namespacesCreateOrUpdate(SUBSCRIPTION, RESOURCE_GROUP, NAMESPACE, { location: "westeurope" }),
  () =>
    client.namespacesCreateOrUpdateIpFilterRule(SUBSCRIPTION, RESOURCE_GROUP, NAMESPACE, IP_RULE, {
      properties: { action: "Accept", ipMask: "10.0.0.0/8" },
    }),
  () => client.namespacesDeleteVirtualNetworkRule(SUBSCRIPTION, RESOURCE_GROUP, NAMESPACE, VNET_RULE),
  async () => client.buildUrl(`/providers/Microsoft.EventHub/namespaces/${NAMESPACE}`, { "api-version": "2018-01-01-preview" }).toString(),
];

const MCP_CALLS: ReadonlyArray<() => Promise<unknown>> = [
  () => tool("operations_list", {}),
  () => tool("namespaces_get", NAMESPACE_INPUT),
  () =>
    tool("namespaces_create_or_update_ip_filter_rule", {
      ...NAMESPACE_INPUT,
      ipFilterRuleName: IP_RULE,
      body: { properties: { action: "Accept", ipMask: "10.0.0.0/8" } },
    }),
  () => tool("clusters_list_by_resource_group", { subscriptionId: SUBSCRIPTION, resourceGroupName: RESOURCE_GROUP }),
  () => tool("namespaces_list_virtual_network_rules", NAMESPACE_INPUT),
  () => tool("namespaces_get_network_rule_set", NAMESPACE_INPUT),
  () => tool("namespaces_list_ip_filter_rules", NAMESPACE_INPUT),
  () => tool("namespaces_delete_ip_filter_rule", { ...NAMESPACE_INPUT, ipFilterRuleName: IP_RULE }),
];

async function main(): Promise<void> {
  for (const call of [...SDK_CALLS, ...MCP_CALLS]) {
    await call();
  }
  const started = performance.now();
  for (let index = 0; index < ITERATIONS; index += 1) {
    const sdk = SDK_CALLS[index % SDK_CALLS.length];
    const mcp = MCP_CALLS[index % MCP_CALLS.length];
    if (sdk === undefined || mcp === undefined) {
      throw new Error("Benchmark call table is empty");
    }
    await sdk();
    await mcp();
  }
  const elapsedMs = performance.now() - started;
  console.log(JSON.stringify({ opsPerSec: Math.round((ITERATIONS / elapsedMs) * 1_000), iterations: ITERATIONS }));
}

await main();
