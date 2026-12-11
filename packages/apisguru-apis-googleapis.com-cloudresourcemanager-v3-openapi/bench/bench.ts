/**
 * Deterministic micro-benchmark: SDK request dispatch + MCP tool dispatch.
 *
 * Prints, as its last line, JSON `{"opsPerSec": number, "iterations": number}`.
 */
import { OrchidClient, type FetchLike } from "../src/client";
import { createMcpServer } from "../src/mcp";

const ITERATIONS = 10_000;

const PAYLOAD = JSON.stringify({
  tagValues: [{ name: "tagValues/1", shortName: "prod", parent: "tagKeys/1" }],
});

const mockFetch: FetchLike = async () => {
  return new Response(PAYLOAD, {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });
};

async function run(): Promise<void> {
  const client = new OrchidClient({
    fetch: mockFetch,
    token: "bench-token",
    maxRetries: 0,
  });
  const server = createMcpServer(client);

  const started = performance.now();
  for (let index = 0; index < ITERATIONS; index += 1) {
    await client.tagValuesGet({ name: `tagValues/${index % 97}` });
    await server.callTool("tagValues_get", { name: `tagValues/${index % 97}` });
  }
  const elapsedMs = performance.now() - started;
  const opsPerSec = Math.round((ITERATIONS / elapsedMs) * 1000);

  console.log(
    JSON.stringify({
      dispatches: ITERATIONS * 2,
      elapsedMs: Math.round(elapsedMs),
    })
  );
  console.log(JSON.stringify({ opsPerSec, iterations: ITERATIONS }));
}

await run();
