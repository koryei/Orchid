/**
 * Deterministic micro-benchmark for the Consumption SDK and MCP dispatch.
 * Runs at least 10000 iterations and prints JSON metrics on the last line.
 */
import { ConsumptionClient, SDK_ENDPOINTS, buildPath, sanitizePathParam } from "../src/client.js";
import { MCP_TOOLS } from "../src/mcp.js";

const ITERATIONS = 12_000;

const okResponse = (): Response =>
  new Response(JSON.stringify({ value: [{ name: "bench", properties: { currency: "USD" } }] }), {
    status: 200,
    headers: { "content-type": "application/json" },
  });

const benchFetch = (async (): Promise<Response> => okResponse()) as unknown as typeof globalThis.fetch;

const client = new ConsumptionClient({ fetch: benchFetch, baseDelayMs: 0, maxRetries: 0 });

function pathFor(index: number): string {
  const endpoint = SDK_ENDPOINTS[index % SDK_ENDPOINTS.length];
  if (!endpoint) return "/providers/Microsoft.Consumption/operations";
  const params: Record<string, string> = {};
  for (const match of endpoint.path.matchAll(/\{([^}]+)\}/g)) {
    const key = match[1];
    if (key) params[key] = key === "scope" ? "subscriptions/sub-1" : "value-1";
  }
  return buildPath(endpoint.path, params);
}

function dispatchSchema(index: number): number {
  const tool = MCP_TOOLS[index % MCP_TOOLS.length];
  if (!tool) return 0;
  const parsed = tool.inputSchema.safeParse({ scope: "subscriptions/sub-1" });
  return parsed.success ? 1 : 0;
}

const startedAt = performance.now();
let checksum = 0;
for (let i = 0; i < ITERATIONS; i++) {
  const path = pathFor(i);
  if (i % 4 === 0) {
    checksum += sanitizePathParam("providers/Microsoft.Billing/billingAccounts/1234").length;
  }
  checksum += dispatchSchema(i);
  const result = await client.listOperations();
  checksum += path.length + (result === undefined ? 0 : 1);
}
const elapsedMs = performance.now() - startedAt;
const opsPerSec = Math.round((ITERATIONS / elapsedMs) * 1000);

if (checksum <= 0) {
  throw new Error("benchmark checksum must be positive");
}

console.log(JSON.stringify({ opsPerSec, iterations: ITERATIONS }));
