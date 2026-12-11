/**
 * Deterministic micro-benchmark for the Network Security SDK and MCP dispatch.
 *
 * Every iteration performs a real SDK call (URL building, header assembly,
 * payload sanitising, response parsing) and a real MCP tool dispatch (strict
 * Zod validation plus handler execution) against an in-process fetch stub.
 * The final line is machine readable:
 *
 *   {"opsPerSec": 123456, "iterations": 12000}
 */
import { NetworkSecurityClient, type FetchLike, type ListUrlListsResponse } from "../src/client";
import { createMcpServer } from "../src/mcp";

const ITERATIONS = 12_000;
const PARENT = "projects/p/locations/global";

const payload = JSON.stringify({
  urlLists: [
    { name: `${PARENT}/urlLists/a`, description: "first", values: ["a.test", "b.test"] },
    { name: `${PARENT}/urlLists/b`, description: "second", values: ["c.test"] },
  ],
  nextPageToken: "next",
});

const stubFetch: FetchLike = async () =>
  new Response(payload, { status: 200, headers: { "Content-Type": "application/json" } });

const client = new NetworkSecurityClient({ fetch: stubFetch, maxRetries: 0 });
const server = createMcpServer(client);

async function run(): Promise<void> {
  // Warm up so the measurement excludes first-call JIT effects.
  for (let warmup = 0; warmup < 500; warmup += 1) {
    await client.listUrlLists(PARENT, { pageSize: 2 });
    await server.callTool("list_url_lists", { parent: PARENT, pageSize: 2 });
  }

  const started = performance.now();
  for (let index = 0; index < ITERATIONS; index += 1) {
    const result: ListUrlListsResponse = await client.listUrlLists(PARENT, {
      pageSize: 2,
      pageToken: `token-${index % 7}`,
    });
    if (result.urlLists?.length !== 2) {
      throw new Error("unexpected SDK response");
    }
    const tool = await server.callTool("list_url_lists", { parent: PARENT, pageSize: 2 });
    if (tool.isError) {
      throw new Error("unexpected MCP tool error");
    }
  }
  const elapsedMs = performance.now() - started;
  const iterations = ITERATIONS;
  const opsPerSec = Math.round((iterations / elapsedMs) * 1_000);
  console.log(JSON.stringify({ opsPerSec, iterations }));
}

await run();
