/**
 * Deterministic micro-benchmark for the Greengrass V2 SDK and MCP server.
 *
 * Every iteration is a real dispatch: SDK iterations go through
 * `GreengrassV2Client.request` (route lookup, path expansion, query
 * serialisation, retry loop and JSON decoding) against an in-process fetch
 * stub, and MCP iterations go through `callTool` (guarded parse, Zod
 * validation and the tool handler). The last line printed is the JSON metrics
 * object consumed by the milestone gate.
 */
import { GreengrassV2Client, type JsonObject } from "../src/client";
import { callTool } from "../src/mcp";

const SDK_ITERATIONS = 7_000;
const MCP_ITERATIONS = 3_000;
const ITERATIONS = SDK_ITERATIONS + MCP_ITERATIONS;

const RESPONSE_BODY = JSON.stringify({
  coreDeviceThingName: "bench-core",
  status: "HEALTHY",
  components: [{ componentName: "com.example.Bench", componentVersion: "1.0.0" }],
});

const stubFetch = async (): Promise<Response> =>
  new Response(RESPONSE_BODY, {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });

const client = new GreengrassV2Client({ fetch: stubFetch as typeof globalThis.fetch });

async function runSdk(): Promise<void> {
  for (let i = 0; i < SDK_ITERATIONS; i += 1) {
    const name: JsonObject = { coreDeviceThingName: `core-${i % 8}` };
    await client.request("GetCoreDevice", name);
  }
}

async function runMcp(): Promise<void> {
  for (let i = 0; i < MCP_ITERATIONS; i += 1) {
    await callTool("GetCoreDevice", { coreDeviceThingName: `core-${i % 8}` }, client);
  }
}

const started = performance.now();
await runSdk();
await runMcp();
const elapsedMs = performance.now() - started;
const opsPerSec = Math.round(ITERATIONS / (elapsedMs / 1000));

console.log(`iterations: ${ITERATIONS} (${SDK_ITERATIONS} SDK, ${MCP_ITERATIONS} MCP)`);
console.log(`elapsedMs: ${elapsedMs.toFixed(2)}`);
console.log(JSON.stringify({ opsPerSec, iterations: ITERATIONS }));
