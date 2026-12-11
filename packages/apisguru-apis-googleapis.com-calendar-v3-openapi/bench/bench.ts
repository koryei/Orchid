/**
 * Deterministic micro-benchmark of the SDK/MCP dispatch path.
 *
 * Every iteration dispatches one operation through the SDK `invoke` shortcut
 * and one through the MCP tool handler against an in-memory mock, and the last
 * line of stdout is the machine-readable JSON summary
 * `{"opsPerSec": N, "iterations": M}` consumed by the milestone gate.
 */
import { CalendarClient, type FetchLike } from "../src/client";
import { createMcpTools, type McpTool } from "../src/mcp";

const ITERATIONS = 20_000;
const WARMUP = 2_000;

const payload = JSON.stringify({ kind: "calendar#colors", items: [{ id: "c1", summary: "Primary" }] });

const fetchImpl: FetchLike = async () => new Response(payload, { status: 200, headers: { "Content-Type": "application/json" } });

const client = new CalendarClient({ fetch: fetchImpl, baseUrl: "https://bench.orchid.test", maxRetries: 0 });
const tools: readonly McpTool[] = createMcpTools(client);
const colorsTool = tools.find((tool) => tool.name === "colors_get");
const eventsTool = tools.find((tool) => tool.name === "events_list");
if (!colorsTool || !eventsTool) {
  throw new Error("benchmark requires the colors_get and events_list tools");
}

const cycle: readonly (() => Promise<unknown>)[] = [
  () => client.invoke("colorsGet"),
  () => client.invoke("eventsList", "primary", { maxResults: 5, singleEvents: true }),
  () => colorsTool.handler({}),
  () => eventsTool.handler({ calendarId: "primary", maxResults: 5 }),
];

async function run(iterations: number): Promise<void> {
  for (let i = 0; i < iterations; i += 1) {
    const step = cycle[i % cycle.length];
    if (step) {
      await step();
    }
  }
}

await run(WARMUP);
const started = performance.now();
await run(ITERATIONS);
const elapsedMs = performance.now() - started;
const opsPerSec = Math.round((ITERATIONS / Math.max(elapsedMs, 0.001)) * 1000);

console.log(JSON.stringify({ opsPerSec, iterations: ITERATIONS }));
