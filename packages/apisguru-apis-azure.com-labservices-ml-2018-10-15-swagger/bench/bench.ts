/**
 * Deterministic micro-benchmark: real SDK dispatch (URL build, header
 * assembly, retry bookkeeping, JSON decode) and MCP tool dispatch through the
 * Zod schema of every tool.
 *
 * Prints `{"opsPerSec": number, "iterations": number}` as its LAST line.
 */
import { OrchidClient, SDK_ENDPOINTS, type FetchLike } from "../src/client";
import { createMcpServer } from "../src/mcp";

const ITERATIONS = Number(process.env.BENCH_ITERATIONS ?? 12_000);

const benchFetch: FetchLike = async (input) => {
  const url = String(input);
  if (url.includes("/labaccounts")) {
    return new Response('{"value":[],"nextLink":null}', { status: 200 });
  }
  return new Response("{}", { status: 200 });
};

const params = {
  subscriptionId: "613192d7-503f-477a-9cfe-4efc3ee2bd60",
  resourceGroupName: "rg",
  labAccountName: "account",
  labName: "lab",
  environmentSettingName: "default",
  environmentName: "env",
  galleryImageName: "image",
  userName: "student@example.com",
  locationName: "westus",
  operationName: "op",
};

async function dispatch(client: OrchidClient): Promise<void> {
  await client.labAccountsListBySubscription(params.subscriptionId, { $top: 5 });
  await client.labAccountsGet(params, { $expand: "properties" });
  await client.operationsGet(params.subscriptionId, params.locationName, params.operationName);
}

async function main(): Promise<void> {
  const client = new OrchidClient({ fetch: benchFetch, accessToken: "bench-token" });
  const server = createMcpServer(client);
  const tool = server.tools.find((entry) => entry.name === "lab_accounts_get");
  if (!tool) {
    throw new Error("lab_accounts_get tool missing");
  }
  const toolInput = {
    subscriptionId: params.subscriptionId,
    resourceGroupName: params.resourceGroupName,
    labAccountName: params.labAccountName,
    $expand: "properties",
  };

  for (let i = 0; i < 200; i += 1) {
    await dispatch(client);
    await tool.handler(toolInput);
  }

  const started = Bun.nanoseconds();
  for (let i = 0; i < ITERATIONS; i += 1) {
    await dispatch(client);
    await tool.handler(toolInput);
  }
  const elapsedNs = Bun.nanoseconds() - started;
  const elapsedSec = elapsedNs / 1e9;
  const opsPerSec = Math.round(ITERATIONS / elapsedSec);

  console.log(
    JSON.stringify({
      opsPerSec,
      iterations: ITERATIONS,
      endpoints: SDK_ENDPOINTS.length,
      tools: server.tools.length,
    })
  );
}

await main();
