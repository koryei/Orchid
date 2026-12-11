import { OrchidClient, SDK_ENDPOINTS, type FetchLike } from "../src/client";
import { MCP_TOOLS } from "../src/mcp";

/**
 * Deterministic micro-benchmark of the real SDK/MCP dispatch path:
 * URL building for every endpoint row, strict Zod validation of an MCP tool
 * input and one full in-memory HTTP round trip per iteration.
 */
const ITERATIONS = 10_000;

const fetchImpl: FetchLike = async () =>
  new Response(JSON.stringify({ value: [{ name: "Microsoft.Cdn/operations/read" }] }), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });

const client = new OrchidClient({ fetch: fetchImpl, accessToken: "bench-token" });
const listOperationsTool = MCP_TOOLS.find((tool) => tool.name === "list_operations");
if (listOperationsTool === undefined) {
  throw new Error("list_operations MCP tool missing");
}
const endpointCount = SDK_ENDPOINTS.length;

const started = performance.now();
for (let i = 0; i < ITERATIONS; i += 1) {
  const endpoint = SDK_ENDPOINTS[i % endpointCount];
  if (endpoint === undefined) {
    throw new Error("empty SDK endpoint table");
  }
  client.buildUrl(endpoint.path);
  const parsed = listOperationsTool.inputSchema.safeParse({ apiVersion: "2016-10-02" });
  if (!parsed.success) {
    throw new Error("MCP schema rejected a valid input");
  }
  await client.listOperations();
}
const elapsedMs = performance.now() - started;
const opsPerSec = Math.round((ITERATIONS / Math.max(elapsedMs, 0.001)) * 1000);

console.log(JSON.stringify({ opsPerSec, iterations: ITERATIONS }));
