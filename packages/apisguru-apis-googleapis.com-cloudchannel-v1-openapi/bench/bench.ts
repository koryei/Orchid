/**
 * Deterministic micro-benchmark over the real SDK and MCP dispatch paths.
 *
 * Every iteration performs a genuine SDK call (route-table lookup, path and
 * query encoding, header construction, response parsing) against an
 * in-memory `fetch` that never touches the network, plus an MCP tool
 * invocation. Only the JSON summary on the last line is machine-read.
 */
import { CloudChannelClient, SDK_ENDPOINTS, type FetchLike } from "../src/client";
import { createMcpServer } from "../src/mcp";

const ITERATIONS = 10_000;
const RESPONSE_BODY = JSON.stringify({ products: [{ name: "products/p1", sku: "sku-1" }], nextPageToken: "t" });

const memoryFetch: FetchLike = async () =>
  new Response(RESPONSE_BODY, { status: 200, headers: { "Content-Type": "application/json" } });

const client = new CloudChannelClient({
  fetch: memoryFetch,
  accessToken: "bench-token",
  apiKey: "bench-key",
  maxRetries: 0,
});
const mcp = createMcpServer(client);

async function dispatch(index: number): Promise<void> {
  const endpoint = SDK_ENDPOINTS[index % SDK_ENDPOINTS.length];
  if (!endpoint) {
    throw new Error("empty endpoint table");
  }
  const methods = client as unknown as Record<string, (params?: Record<string, unknown>) => Promise<unknown>>;
  const method = methods[endpoint.operationId];
  if (!method) {
    throw new Error(`missing SDK method ${endpoint.operationId}`);
  }
  const params: Record<string, unknown> = { pageSize: 10, filter: "BASIC" };
  for (const match of endpoint.path.matchAll(/\{([^}]+)\}/g)) {
    params[match[1] ?? ""] = "accounts/A1/customers/C1";
  }
  await method.call(client, params);
  const tool = mcp.tools[index % mcp.tools.length];
  if (!tool) {
    throw new Error("empty MCP catalogue");
  }
  await tool.handler({ parent: "accounts/A1", name: "accounts/A1/customers/C1", pageSize: 10 });
}

let completed = 0;
const started = performance.now();
for (let index = 0; index < ITERATIONS; index += 1) {
  await dispatch(index);
  completed += 1;
}
const elapsedMs = performance.now() - started;
const opsPerSec = Math.round((completed / Math.max(elapsedMs, 0.001)) * 1000);

console.log(`bench: ${completed} SDK+MCP dispatches in ${elapsedMs.toFixed(1)}ms`);
console.log(JSON.stringify({ opsPerSec, iterations: completed }));
