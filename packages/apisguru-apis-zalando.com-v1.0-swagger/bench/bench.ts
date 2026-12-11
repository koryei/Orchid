/**
 * Deterministic micro-benchmark of SDK and MCP dispatch throughput.
 *
 * Every iteration performs one SDK request against an in-process fetch stub
 * (URL building, header assembly, JSON parsing, sanitising) plus one MCP tool
 * call (Zod validation + handler dispatch). The last printed line is JSON:
 * `{"opsPerSec": number, "iterations": number}`.
 */
import { OrchidClient } from "../src/client";
import { createMcpServer } from "../src/mcp";

const ITERATIONS = 20_000;

const PAYLOAD = JSON.stringify({
  id: "BE824G002-C11",
  name: "Top",
  brand: { key: "N12", name: "Zign" },
  units: [{ id: "BE824G002-C110400000", size: "36", available: true }],
});

const respond = async (): Promise<Response> =>
  new Response(PAYLOAD, { status: 200, headers: { "Content-Type": "application/json" } });

const client = new OrchidClient({ fetch: respond, maxRetries: 0 });
const mcp = createMcpServer(new OrchidClient({ fetch: respond, maxRetries: 0 }));

async function dispatch(): Promise<void> {
  const article = await client.getArticle("BE824G002-C11", { fields: ["brand.key", "units"] });
  if (article.id !== "BE824G002-C11") {
    throw new Error("unexpected SDK payload");
  }
  const tool = await mcp.callTool("get_brand", { key: "N12" });
  if (tool.isError === true) {
    throw new Error("unexpected MCP error");
  }
}

// Warm up so the measured loop runs on optimised code paths.
for (let warm = 0; warm < 500; warm += 1) {
  await dispatch();
}

const started = performance.now();
for (let iteration = 0; iteration < ITERATIONS; iteration += 1) {
  await dispatch();
}
const elapsedMs = performance.now() - started;
const opsPerSec = Math.round((ITERATIONS / elapsedMs) * 1000);

console.log(JSON.stringify({ opsPerSec, iterations: ITERATIONS }));
