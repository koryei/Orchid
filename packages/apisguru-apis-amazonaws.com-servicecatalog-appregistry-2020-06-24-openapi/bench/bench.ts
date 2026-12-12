/**
 * Dispatch benchmark for the AppRegistry SDK and MCP server.
 *
 * Measures how many real SDK and MCP dispatches per second the package can do
 * against an in-process stub transport, so the number reflects dispatch cost
 * (path building, guards, JSON encoding/decoding, Zod validation) rather than
 * network latency. Each iteration performs one SDK call and one MCP tool call.
 *
 * The last line of stdout is the machine-readable result:
 *   {"opsPerSec": N, "iterations": M}
 */
import { AppRegistryClient, type JsonObject } from "../src/client";
import { MCP_TOOLS, callTool } from "../src/mcp";

const APP_ARN = "arn:aws:servicecatalog:us-east-1:123456789012:/applications/abc123";
const ITERATIONS = Math.max(10_000, Number(process.env.BENCH_ITERATIONS ?? 10_000));

const RESPONSE_BODY = JSON.stringify({
  id: "abc123",
  arn: APP_ARN,
  name: "bench-app",
  applications: [{ id: "abc123", name: "bench-app" }],
  resources: [{ name: "stack", arn: APP_ARN }],
  nextToken: "next-token-value",
});

function stubFetch(): typeof globalThis.fetch {
  const impl = async (): Promise<Response> =>
    new Response(RESPONSE_BODY, {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  return impl as unknown as typeof globalThis.fetch;
}

/** MCP tool calls, each paired with a valid input payload. */
const TOOL_INPUTS: ReadonlyArray<readonly [string, JsonObject]> = [
  ["GetApplication", { application: "bench-app" }],
  ["ListApplications", { maxResults: 10 }],
  ["ListAssociatedResources", { application: "bench-app", maxResults: 5 }],
  ["GetConfiguration", {}],
  ["ListTagsForResource", { resourceArn: APP_ARN }],
];

async function run(): Promise<void> {
  const client = new AppRegistryClient({ fetch: stubFetch(), maxRetries: 0 });
  const started = performance.now();

  for (let i = 0; i < ITERATIONS; i += 1) {
    const entry = TOOL_INPUTS[i % TOOL_INPUTS.length];
    if (entry === undefined) {
      throw new Error("empty benchmark table");
    }
    await client.getApplication({ application: "bench-app" });
    await callTool(entry[0], entry[1], client);
  }

  const elapsedMs = performance.now() - started;
  const dispatches = ITERATIONS * 2;
  const opsPerSec = Math.round((dispatches / elapsedMs) * 1000);
  console.log(`tools: ${MCP_TOOLS.length}, dispatches: ${dispatches}, ms: ${elapsedMs.toFixed(1)}`);
  console.log(JSON.stringify({ opsPerSec, iterations: ITERATIONS }));
}

await run();
