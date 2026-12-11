/**
 * Deterministic micro-benchmark for the SDK and MCP dispatch paths.
 *
 * Prints one JSON line as its LAST line:
 *   {"opsPerSec": <number>, "iterations": <number>}
 */
import { GkeHubClient, SDK_ENDPOINTS } from "../src/client";
import { MCP_TOOLS } from "../src/mcp";

const ITERATIONS = 10000;
const PARENT = "projects/p1/locations/global";

const body = JSON.stringify({ resources: [], nextPageToken: "" });
const mockFetch = ((_input: string | URL | Request): Promise<Response> =>
  Promise.resolve(
    new Response(body, { status: 200, headers: { "Content-Type": "application/json" } })
  )) as unknown as typeof globalThis.fetch;

const client = new GkeHubClient({ fetch: mockFetch, maxRetries: 0 });

const tool = MCP_TOOLS.find((entry) => entry.name === "memberships_list");
if (tool === undefined) {
  throw new Error("bench requires the memberships_list tool");
}
const toolInput = { parent: PARENT, pageSize: 10 };
const endpointCount = SDK_ENDPOINTS.length;

const started = performance.now();
for (let i = 0; i < ITERATIONS; i += 1) {
  await client.listMemberships({ parent: PARENT }, { query: { pageSize: i % 100 } });
  await client.buildUrl(SDK_ENDPOINTS[i % endpointCount]?.path ?? "/v1alpha", { pageToken: "t" });
  await tool.handler(toolInput, client);
}
const elapsedMs = performance.now() - started;
const iterations = ITERATIONS;
const opsPerSec = Math.round((iterations / elapsedMs) * 1000);
console.log(JSON.stringify({ opsPerSec, iterations }));
