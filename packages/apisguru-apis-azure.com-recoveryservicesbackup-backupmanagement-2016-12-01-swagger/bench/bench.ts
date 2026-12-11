/**
 * Deterministic micro-benchmark for the backup management SDK and MCP server.
 *
 * Runs real SDK dispatches (URL building, header assembly, JSON decoding) and
 * real MCP tool dispatches (Zod validation plus handler execution) against an
 * in-process fetch stub, then prints a single JSON metrics line.
 */
import { BackupManagementClient, type FetchLike, type VaultParams } from "../src/client";
import { createMcpServer, type McpServer } from "../src/mcp";

/** Total dispatches executed by the benchmark. */
const ITERATIONS = 10_000;

const vaultParams: VaultParams = {
  subscriptionId: "11111111-2222-3333-4444-555555555555",
  resourceGroupName: "rg-backup",
  vaultName: "vault-1",
};

const containerParams = {
  ...vaultParams,
  fabricName: "Azure",
  containerName: "iaasvmcontainer;vm1",
};

const itemParams = { ...containerParams, protectedItemName: "iaasvmprotecteditem;vm1" };

const POLICY_BODY = JSON.stringify({ value: [{ name: "DefaultPolicy" }], nextLink: "next" });

/** In-process fetch stub returning a fixed JSON payload. */
const stubFetch: FetchLike = async (input, init) => {
  const url = new URL(input instanceof Request ? input.url : String(input));
  if (url.pathname.endsWith("/backupSecurityPIN")) {
    return new Response(JSON.stringify({ securityPIN: "1234" }), { status: 200 });
  }
  if (init?.method === "DELETE" || init?.method === "POST" || init?.method === "PUT") {
    return new Response("", { status: 202, headers: { Location: "/operationResults/op-1" } });
  }
  return new Response(POLICY_BODY, { status: 200 });
};

const client = new BackupManagementClient({ fetch: stubFetch, token: "bench-token" });
const mcp: McpServer = createMcpServer(client);

/** One unit of work: alternating SDK and MCP dispatches. */
async function dispatch(index: number): Promise<void> {
  switch (index % 6) {
    case 0:
      await client.backupPoliciesList({ ...vaultParams, filter: "backupManagementType eq 'AzureIaasVM'" });
      return;
    case 1:
      await client.recoveryPointsList({ ...itemParams, filter: "startDate eq '2020-01-01'" });
      return;
    case 2:
      await client.protectedItemsDelete(itemParams);
      return;
    case 3:
      await mcp.callTool("backupPolicies_list", { ...vaultParams, filter: "status eq 'Completed'" });
      return;
    case 4:
      await mcp.callTool("securityPINs_get", vaultParams);
      return;
    default:
      await mcp.callTool("protectionContainers_get", containerParams);
  }
}

const started = performance.now();
for (let index = 0; index < ITERATIONS; index += 1) {
  await dispatch(index);
}
const elapsedMs = performance.now() - started;
const opsPerSec = Math.round((ITERATIONS / Math.max(elapsedMs, 0.001)) * 1000);

process.stdout.write(`${JSON.stringify({ opsPerSec, iterations: ITERATIONS })}\n`);
