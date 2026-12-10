/**
 * Deterministic micro-benchmark for the App Service Environments SDK/MCP dispatch path.
 *
 * Prints `{"opsPerSec": number, "iterations": number}` on the last line.
 */
import { MCP_TOOLS, OrchidClient, createMcpServer, type FetchLike } from "../src/index";

const ITERATIONS = 10_000;
const WARMUP = 200;
const SUBSCRIPTION = "sub-123";

const payload = JSON.stringify({ value: [{ name: "wp-1", properties: { workerCount: 2 } }] });

const instantFetch: FetchLike = async () =>
  new Response(payload, { status: 200, headers: { "Content-Type": "application/json" } });

const client = new OrchidClient({ fetch: instantFetch, subscriptionId: SUBSCRIPTION });
const server = createMcpServer(client);

const CANDIDATE_INPUTS: readonly Record<string, unknown>[] = [
  {
    subscriptionId: SUBSCRIPTION,
    resourceGroupName: "rg-1",
    name: "ase-1",
    workerPoolName: "wp-1",
    instance: "0",
    diagnosticsName: "diag",
    parameters: { location: "westus", properties: { workerCount: 1 } },
  },
  {
    subscriptionId: SUBSCRIPTION,
    resourceGroupName: "rg-1",
    name: "ase-1",
    workerPoolName: "wp-1",
    instance: "0",
    parameters: { location: "westus", properties: { workerCount: 1 } },
  },
  {
    subscriptionId: SUBSCRIPTION,
    resourceGroupName: "rg-1",
    name: "ase-1",
    workerPoolName: "wp-1",
    instance: "0",
    parameters: { properties: { workerCount: 1 } },
  },
  {
    subscriptionId: SUBSCRIPTION,
    resourceGroupName: "rg-1",
    name: "ase-1",
    workerPoolName: "wp-1",
    parameters: { properties: { workerCount: 1 } },
  },
  { subscriptionId: SUBSCRIPTION, resourceGroupName: "rg-1", name: "ase-1", workerPoolName: "wp-1", instance: "0" },
  { subscriptionId: SUBSCRIPTION, resourceGroupName: "rg-1", name: "ase-1", workerPoolName: "wp-1" },
  { subscriptionId: SUBSCRIPTION, resourceGroupName: "rg-1", name: "ase-1" },
  { subscriptionId: SUBSCRIPTION, resourceGroupName: "rg-1" },
  { subscriptionId: SUBSCRIPTION },
];

interface Dispatch {
  readonly name: string;
  readonly input: Record<string, unknown>;
}

function buildDispatches(): Dispatch[] {
  const dispatches: Dispatch[] = [];
  for (const tool of MCP_TOOLS) {
    for (const candidate of CANDIDATE_INPUTS) {
      const parsed = tool.inputSchema.safeParse(candidate);
      if (parsed.success) {
        dispatches.push({ name: tool.name, input: parsed.data as Record<string, unknown> });
        break;
      }
    }
  }
  return dispatches;
}

const dispatches = buildDispatches();
if (dispatches.length === 0) {
  throw new Error("no dispatchable MCP tools for the benchmark");
}

const sdkParams = { resourceGroupName: "rg-1", name: "ase-1" };

async function dispatch(index: number): Promise<void> {
  if (index % 2 === 0) {
    await client.listWorkerPools(sdkParams);
    return;
  }
  const entry = dispatches[(index >> 1) % dispatches.length];
  if (!entry) {
    throw new Error("dispatch rotation is empty");
  }
  const result = await server.callTool(entry.name, entry.input);
  if (result.isError) {
    throw new Error(`MCP dispatch failed for ${entry.name}: ${result.content[0]?.text ?? ""}`);
  }
}

async function main(): Promise<void> {
  for (let warmup = 0; warmup < WARMUP; warmup += 1) {
    await dispatch(warmup);
  }
  const started = performance.now();
  for (let i = 0; i < ITERATIONS; i += 1) {
    await dispatch(i);
  }
  const elapsedMs = performance.now() - started;
  const opsPerSec = elapsedMs > 0 ? Math.round((ITERATIONS / elapsedMs) * 1000) : ITERATIONS * 1000;
  console.log(JSON.stringify({ opsPerSec, iterations: ITERATIONS }));
}

await main();
