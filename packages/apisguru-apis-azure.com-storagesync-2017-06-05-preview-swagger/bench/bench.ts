import { createClient } from "../src/client";
import { MCP_TOOLS } from "../src/mcp";

const ITERATIONS = 12_000;
const client = createClient({ token: "bench-token" });
const query = { "api-version": client.apiVersion, top: 50 };

for (let i = 0; i < 1_000; i += 1) {
  client.buildUrl("/providers/Microsoft.StorageSync/operations", query);
}

const start = performance.now();
for (let i = 0; i < ITERATIONS; i += 1) {
  client.buildUrl("/providers/Microsoft.StorageSync/operations", query);
}
const elapsedMs = performance.now() - start;

let dispatched = 0;
for (const tool of MCP_TOOLS) {
  const parsed = tool.inputSchema.safeParse({});
  if (!parsed.success && typeof tool.handler === "function") dispatched += 1;
}
if (dispatched === 0) {
  throw new Error("benchmark expected at least one rejecting MCP tool dispatch");
}

const opsPerSec = Math.round((ITERATIONS / Math.max(elapsedMs, 0.001)) * 1000);
console.log(JSON.stringify({ opsPerSec, iterations: ITERATIONS }));
