/**
 * Deterministic micro-benchmark for the SDK request pipeline and MCP dispatch.
 *
 * Runs at least 10000 real dispatches against an in-process fetch stub and
 * prints `{"opsPerSec": N, "iterations": M}` as its last line.
 */

import { OrchidClient, type FetchLike } from "../src/client";
import { createMcpServer } from "../src/mcp";

const ITERATIONS = 12_000;
const SUB = "5b4b650e-28b9-4790-b3ab-ddbd88d727c4";
const RG = "examplerg";
const TOPIC = "exampletopic1";
const DOMAIN = "exampledomain1";
const SCOPE = `subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.EventGrid/topics/${TOPIC}`;
const PAYLOAD = JSON.stringify({ name: TOPIC, location: "westus2", value: [] });

/** In-process fetch stub: no sockets, no timers, identical work per call. */
const stubFetch: FetchLike = async () =>
  new Response(PAYLOAD, { status: 200, headers: { "Content-Type": "application/json" } });

const base = { subscriptionId: SUB, resourceGroupName: RG };
const domain = { ...base, domainName: DOMAIN };
const topic = { ...base, topicName: TOPIC };
const scoped = { scope: SCOPE, eventSubscriptionName: "examplesubscription1" };

interface Bench {
  readonly label: string;
  readonly call: (client: OrchidClient) => Promise<unknown>;
  readonly tool: string;
  readonly toolInput: Record<string, unknown>;
}

const BENCHES: readonly Bench[] = [
  {
    label: "operationsList",
    call: (client) => client.operationsList(),
    tool: "operations_list",
    toolInput: {},
  },
  {
    label: "topicTypesList",
    call: (client) => client.topicTypesList(),
    tool: "topic_types_list",
    toolInput: {},
  },
  {
    label: "topicTypesGet",
    call: (client) => client.topicTypesGet({ topicTypeName: "Microsoft.Storage.StorageAccounts" }),
    tool: "topic_types_get",
    toolInput: { topicTypeName: "Microsoft.Storage.StorageAccounts" },
  },
  {
    label: "topicsListByResourceGroup",
    call: (client) => client.topicsListByResourceGroup({ ...base, filter: "name eq 'a'", top: 5 }),
    tool: "topics_list_by_resource_group",
    toolInput: { ...base, filter: "name eq 'a'", top: 5 },
  },
  {
    label: "topicsGet",
    call: (client) => client.topicsGet(topic),
    tool: "topics_get",
    toolInput: topic,
  },
  {
    label: "topicsCreateOrUpdate",
    call: (client) => client.topicsCreateOrUpdate({ ...topic, body: { location: "westus2" } }),
    tool: "topics_create_or_update",
    toolInput: { ...topic, body: { location: "westus2" } },
  },
  {
    label: "topicsUpdate",
    call: (client) => client.topicsUpdate({ ...topic, body: { tags: { a: "b" } } }),
    tool: "topics_update",
    toolInput: { ...topic, body: { tags: { a: "b" } } },
  },
  {
    label: "topicsDelete",
    call: (client) => client.topicsDelete(topic),
    tool: "topics_delete",
    toolInput: topic,
  },
  {
    label: "topicsRegenerateKey",
    call: (client) => client.topicsRegenerateKey({ ...topic, body: { keyName: "key1" } }),
    tool: "topics_regenerate_key",
    toolInput: { ...topic, body: { keyName: "key1" } },
  },
  {
    label: "domainsGet",
    call: (client) => client.domainsGet(domain),
    tool: "domains_get",
    toolInput: domain,
  },
  {
    label: "domainTopicsListByDomain",
    call: (client) => client.domainTopicsListByDomain(domain),
    tool: "domain_topics_list_by_domain",
    toolInput: domain,
  },
  {
    label: "eventSubscriptionsGet",
    call: (client) => client.eventSubscriptionsGet(scoped),
    tool: "event_subscriptions_get",
    toolInput: scoped,
  },
  {
    label: "eventSubscriptionsListByResource",
    call: (client) =>
      client.eventSubscriptionsListByResource({
        ...base,
        providerNamespace: "Microsoft.Storage",
        resourceTypeName: "storageAccounts",
        resourceName: "examplesa",
      }),
    tool: "event_subscriptions_list_by_resource",
    toolInput: {
      ...base,
      providerNamespace: "Microsoft.Storage",
      resourceTypeName: "storageAccounts",
      resourceName: "examplesa",
    },
  },
];

async function main(): Promise<void> {
  const client = new OrchidClient({ fetch: stubFetch, maxRetries: 0 });
  const server = createMcpServer(new OrchidClient({ fetch: stubFetch, maxRetries: 0 }));
  let iterations = 0;
  const started = performance.now();
  for (let i = 0; i < ITERATIONS; i += 1) {
    const bench = BENCHES[i % BENCHES.length];
    if (bench === undefined) {
      continue;
    }
    await bench.call(client);
    iterations += 1;
    if (i % 3 === 0) {
      await server.callTool(bench.tool, bench.toolInput);
    }
  }
  const elapsedMs = Math.max(performance.now() - started, 0.001);
  const opsPerSec = Math.round((iterations / elapsedMs) * 1000);
  console.log(JSON.stringify({ opsPerSec, iterations }));
}

await main();
