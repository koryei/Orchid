/**
 * Deterministic micro-benchmark for the Azure Network SDK and MCP dispatch.
 *
 * Every iteration builds a real request URL through the SDK transport against
 * a zero-latency in-process fetch stub and dispatches a real MCP tool call, so
 * the measured work covers URL construction, header handling, response
 * parsing and Zod schema validation.
 *
 * Prints a single JSON line: {"opsPerSec": number, "iterations": number}.
 */
import { AzureNetworkClient } from "../src/client";
import { MCP_TOOLS_BY_NAME } from "../src/mcp";

const ITERATIONS = 20_000;

const stubFetch = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
  const url = String(input);
  const body = {
    value: [{ name: "vnet1", id: url.slice(0, 48), properties: { addressSpace: { addressPrefixes: ["10.0.0.0/16"] } } }],
    method: init?.method ?? "GET",
  };
  return new Response(JSON.stringify(body), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });
};

const client = new AzureNetworkClient({
  baseUrl: "https://management.azure.com",
  subscriptionId: "bench-sub",
  apiVersion: "2019-02-01",
  token: "bench-token",
  fetch: stubFetch as typeof globalThis.fetch,
  maxRetries: 0,
  sleep: async () => {},
});

const subnetArgs = { resourceGroupName: "bench-rg", virtualNetworkName: "bench-vnet" };
const listSubnetsTool = MCP_TOOLS_BY_NAME.get("list_subnets");
const subnetSchema = listSubnetsTool?.inputSchema;

function countEntries(result: unknown): number {
  const entries = (result as { value?: unknown[] } | null | undefined)?.value;
  return Array.isArray(entries) ? entries.length : 0;
}

async function runSdkDispatch(): Promise<number> {
  let checksum = 0;
  for (let i = 0; i < ITERATIONS; i += 1) {
    const result = await client.listSubnets(`rg-${i % 7}`, `vnet-${i % 11}`);
    checksum += countEntries(result);
  }
  return checksum;
}

async function runMcpDispatch(): Promise<number> {
  if (!listSubnetsTool || !subnetSchema) {
    throw new Error("list_subnets tool is unavailable");
  }
  const dispatch = listSubnetsTool.handler;
  let checksum = 0;
  for (let i = 0; i < ITERATIONS; i += 1) {
    const parsed = subnetSchema.safeParse({ ...subnetArgs, subscriptionId: `sub-${i % 13}` });
    if (!parsed.success) {
      throw new Error("benchmark arguments failed schema validation");
    }
    checksum += countEntries(await dispatch(parsed.data, client));
  }
  return checksum;
}

const startedAt = performance.now();
await runSdkDispatch();
await runMcpDispatch();
const elapsedMs = Math.max(performance.now() - startedAt, 0.001);
const iterations = ITERATIONS * 2;
const opsPerSec = Math.round((iterations / elapsedMs) * 1000);

console.log(JSON.stringify({ opsPerSec, iterations }));
