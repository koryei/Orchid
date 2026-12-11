/**
 * Deterministic micro-benchmark for the Service Fabric Mesh SDK and MCP server.
 *
 * Runs real SDK dispatches (URL building, path filling, payload sanitizing,
 * JSON decoding, retry classification) against an in-process fetch double and
 * real MCP tool handler invocations, then prints the throughput as JSON on the
 * last line: {"opsPerSec": number, "iterations": number}.
 */
import { ServiceFabricMeshClient, type FetchLike } from "../src/client";
import { createMcpServer } from "../src/mcp";

const SUBSCRIPTION = "00000000-0000-0000-0000-000000000000";
const RESOURCE_GROUP = "sbz_demo";
const ITERATIONS = 10_000;

function payloadFor(url: URL): unknown {
  if (url.pathname.endsWith("list_value")) {
    return { value: "plain" };
  }
  if (url.pathname.endsWith("/logs")) {
    return { content: "line" };
  }
  return { value: [{ name: "sample", properties: { status: "Ready" } }] };
}

const fetchDouble: FetchLike = async (input) => {
  const url = new URL(input instanceof Request ? input.url : String(input));
  return new Response(JSON.stringify(payloadFor(url)), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });
};

/** Dispatch every workload of one iteration; returns the number of operations. */
async function iteration(client: ServiceFabricMeshClient, mcp: ReturnType<typeof createMcpServer>): Promise<number> {
  let ops = 0;
  await client.operationsList();
  await client.applicationListBySubscription(SUBSCRIPTION);
  await client.applicationListByResourceGroup(SUBSCRIPTION, RESOURCE_GROUP);
  await client.applicationGet(SUBSCRIPTION, RESOURCE_GROUP, "sampleApplication");
  await client.applicationCreate(SUBSCRIPTION, RESOURCE_GROUP, "sampleApplication", {
    location: "EastUS",
    properties: { description: "bench", services: [] },
  });
  await client.serviceReplicaGet(SUBSCRIPTION, RESOURCE_GROUP, "app", "svc", "0");
  await client.codePackageGetContainerLogs(SUBSCRIPTION, RESOURCE_GROUP, "app", "svc", "0", "code", 100);
  await client.secretValueListValue(SUBSCRIPTION, RESOURCE_GROUP, "secret", "v1");
  await client.volumeCreate(SUBSCRIPTION, RESOURCE_GROUP, "volume", {
    location: "EastUS",
    properties: { provider: "SFAzureFile" },
  });
  await client.applicationDelete(SUBSCRIPTION, RESOURCE_GROUP, "sampleApplication");
  ops += 10;

  await mcp.callTool("operations_list", {});
  await mcp.callTool("application_list_by_resource_group", {
    subscriptionId: SUBSCRIPTION,
    resourceGroupName: RESOURCE_GROUP,
  });
  await mcp.callTool("secret_value_list_value", {
    subscriptionId: SUBSCRIPTION,
    resourceGroupName: RESOURCE_GROUP,
    secretResourceName: "secret",
    secretValueResourceName: "v1",
  });
  ops += 3;
  return ops;
}

async function main(): Promise<void> {
  const client = new ServiceFabricMeshClient({ fetch: fetchDouble, token: "bench-token", maxRetries: 0 });
  const mcp = createMcpServer(client);

  await iteration(client, mcp);

  const started = performance.now();
  let iterations = 0;
  let ops = 0;
  while (iterations < ITERATIONS) {
    ops += await iteration(client, mcp);
    iterations += 1;
  }
  const elapsed = Math.max(performance.now() - started, 0.001);
  const opsPerSec = Math.round((ops / elapsed) * 1000);
  console.log(JSON.stringify({ opsPerSec, iterations }));
}

await main();
