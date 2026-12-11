/**
 * Deterministic micro-benchmark of real SDK and MCP dispatch.
 *
 * Every iteration runs a full SDK call against an in-process fetch stub (URL
 * resolution, security screening, JSON encoding, response parsing) or an MCP
 * tool dispatch (prototype-pollution screening, Zod validation, handler). The
 * last line is machine readable: {"opsPerSec": N, "iterations": M}.
 */
import {
  MachineLearningClient,
  SDK_ENDPOINTS,
  type JsonObject,
  type OperationId,
} from "../src/client";
import { MCP_TOOLS, callTool } from "../src/mcp";

/** Minimum number of dispatch iterations the benchmark always runs. */
export const MIN_ITERATIONS = 10000;

const BASE = "https://machinelearning.us-east-1.amazonaws.com";
const MODEL_ID = "exampleModelId";

const stubFetch = async (): Promise<Response> =>
  new Response(JSON.stringify({ MLModelId: MODEL_ID, Status: "COMPLETED" }), {
    status: 200,
    headers: { "Content-Type": "application/x-amz-json-1.1" },
  });

const client = new MachineLearningClient({
  baseUrl: BASE,
  fetch: stubFetch as unknown as typeof globalThis.fetch,
  maxRetries: 0,
});

const mcpInput: JsonObject = {
  MLModelId: MODEL_ID,
  FilterVariable: "Status",
  EQ: "COMPLETED",
  Limit: 10,
};

const sdkBody: JsonObject = { MLModelId: MODEL_ID };

async function dispatch(iterations: number): Promise<void> {
  for (let i = 0; i < iterations; i += 1) {
    const endpoint = SDK_ENDPOINTS[i % SDK_ENDPOINTS.length];
    const tool = MCP_TOOLS[i % MCP_TOOLS.length];
    if (endpoint === undefined || tool === undefined) continue;
    if (i % 2 === 0) {
      await client.call(endpoint.operationId as OperationId, sdkBody);
    } else {
      await callTool(tool.name, mcpInput, client);
    }
  }
}

const iterations = MIN_ITERATIONS;
const started = performance.now();
await dispatch(iterations);
const elapsedMs = performance.now() - started;
const opsPerSec = Math.round((iterations / elapsedMs) * 1000);
console.log(JSON.stringify({ opsPerSec, iterations }));
