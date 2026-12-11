/**
 * Deterministic micro-benchmark for the SDK transport and the MCP dispatch
 * path. Runs >= 10000 iterations with an in-memory fetch (no sockets) and
 * prints the JSON metrics on the last line.
 */
import { LakeFormationClient, type JsonObject } from "../src/client";
import { callTool } from "../src/mcp";

const ITERATIONS = 12_000;

/** An in-memory fetch that answers every request with a small JSON payload. */
const memoryFetch = (async (input: string | URL | Request): Promise<Response> => {
  const url =
    typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
  const operation = url.slice(url.lastIndexOf("/") + 1).split("?")[0] ?? "";
  return new Response(JSON.stringify({ ok: true, operation }), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });
}) as typeof globalThis.fetch;

const client = new LakeFormationClient({
  baseUrl: "https://lakeformation.us-east-1.amazonaws.com",
  fetch: memoryFetch,
});

const tagInput: JsonObject = { CatalogId: "111122223333", TagKey: "department", TagValues: ["eng"] };
const queryInput: JsonObject = { QueryId: "a1b2c3d4-e5f6-7890-abcd-ef1234567890" };

async function run(): Promise<void> {
  const started = performance.now();
  for (let i = 0; i < ITERATIONS; i += 1) {
    if (i % 3 === 0) {
      await client.getLFTag({ TagKey: "department" });
    } else if (i % 3 === 1) {
      await callTool("CreateLFTag", tagInput, client);
    } else {
      await callTool("GetQueryState", queryInput, client);
    }
  }
  const elapsedMs = performance.now() - started;
  const opsPerSec = Math.round((ITERATIONS / elapsedMs) * 1000);
  console.log(JSON.stringify({ opsPerSec, iterations: ITERATIONS }));
}

await run();
