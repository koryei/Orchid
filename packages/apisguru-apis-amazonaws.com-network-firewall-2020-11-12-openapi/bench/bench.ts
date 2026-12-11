/**
 * Deterministic micro-benchmark for the Network Firewall SDK and MCP server.
 *
 * Measures real dispatch cost: SDK method resolution, payload sanitisation,
 * URL construction, MCP schema validation and tool lookup, all against an
 * in-process fetch stub so no network is involved.
 *
 * Prints one JSON line on stdout: {"opsPerSec": number, "iterations": number}.
 */
import { NetworkFirewallClient, OPERATIONS, type JsonObject } from "../src/client";
import { MCP_TOOLS, callTool } from "../src/mcp";

const ITERATIONS = 10_000;
const WARMUP = 500;

const stubFetch = async (): Promise<Response> =>
  new Response(JSON.stringify({ Firewall: { FirewallId: "bench" } }), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });

const client = new NetworkFirewallClient({
  baseUrl: "https://network-firewall.us-east-1.amazonaws.com",
  fetch: stubFetch as unknown as typeof globalThis.fetch,
  maxRetries: 0,
  timeoutMs: 60_000,
});

const payload: JsonObject = {
  FirewallName: "edge",
  FirewallPolicyArn: "arn:aws:network-firewall:us-east-1:1:firewall-policy/p",
  VpcId: "vpc-1",
  SubnetMappings: [{ SubnetId: "subnet-1" }],
  Tags: [{ Key: "k", Value: "v" }],
};

const operations = OPERATIONS.map((operation) => operation.operationId);
const describeTool = MCP_TOOLS.find((tool) => tool.name === "DescribeFirewall");

async function sdkDispatch(step: number): Promise<void> {
  const operationId = operations[step % operations.length] ?? "DescribeFirewall";
  const method = `${operationId.charAt(0).toLowerCase()}${operationId.slice(1)}`;
  const target = (client as unknown as Record<string, unknown>)[method];
  if (typeof target !== "function") {
    throw new Error(`missing SDK method ${method}`);
  }
  const call = target as (body: JsonObject) => Promise<JsonObject>;
  await call.call(client, payload);
}

async function mcpDispatch(step: number): Promise<void> {
  if (describeTool === undefined) {
    throw new Error("missing MCP tool DescribeFirewall");
  }
  const parsed = describeTool.inputSchema.safeParse({ FirewallName: "edge" });
  if (!parsed.success) {
    throw new Error("benchmark input rejected by the MCP schema");
  }
  if (step % 10 === 0) {
    await callTool("DescribeFirewall", { FirewallName: "edge" }, client);
    return;
  }
  await describeTool.handler(parsed.data, client);
}

async function run(label: string, work: (step: number) => Promise<void>): Promise<number> {
  for (let step = 0; step < WARMUP; step += 1) {
    await work(step);
  }
  const started = performance.now();
  for (let step = 0; step < ITERATIONS; step += 1) {
    await work(step);
  }
  const elapsed = performance.now() - started;
  const opsPerSec = Math.round((ITERATIONS / elapsed) * 1000);
  console.error(`${label}: ${opsPerSec} ops/sec over ${ITERATIONS} iterations`);
  return opsPerSec;
}

const sdkOps = await run("sdk-dispatch", sdkDispatch);
const mcpOps = await run("mcp-dispatch", mcpDispatch);

console.log(JSON.stringify({ opsPerSec: Math.min(sdkOps, mcpOps), iterations: ITERATIONS }));
