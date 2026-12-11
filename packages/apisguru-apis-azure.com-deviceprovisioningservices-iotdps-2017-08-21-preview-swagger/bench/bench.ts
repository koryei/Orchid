/**
 * Deterministic micro-benchmark: dispatches real MCP tool handlers (which in
 * turn drive the SDK client and its request pipeline) against an in-process
 * fetch stub, then prints {"opsPerSec": N, "iterations": M} as its last line.
 */
import { createTools } from "../src/mcp.js";

const ITERATIONS = 12_000;
const WARMUP = 500;

const SCOPE = { subscriptionId: "sub-1", resourceGroupName: "rg", provisioningServiceName: "dps-1" };
const CERT = { ...SCOPE, certificateName: "cert", ifMatch: "etag-1" };

interface Dispatch {
  tool: string;
  input: Record<string, unknown>;
}

const DISPATCHES: readonly Dispatch[] = [
  { tool: "iotdps_operations_list", input: {} },
  { tool: "iotdps_check_name_availability", input: { subscriptionId: "sub-1", body: { name: "dps-1" } } },
  { tool: "iotdps_list_by_subscription", input: { subscriptionId: "sub-1" } },
  { tool: "iotdps_list_by_resource_group", input: { subscriptionId: "sub-1", resourceGroupName: "rg" } },
  { tool: "iotdps_delete_provisioning_service", input: SCOPE },
  { tool: "iotdps_get_provisioning_service", input: SCOPE },
  {
    tool: "iotdps_create_or_update_provisioning_service",
    input: { ...SCOPE, body: { location: "eastus", properties: { allocationPolicy: "Hashed" }, sku: {} } },
  },
  { tool: "iotdps_certificates_list", input: SCOPE },
  { tool: "iotdps_certificate_delete", input: CERT },
  { tool: "iotdps_certificate_get", input: CERT },
  { tool: "iotdps_certificate_create_or_update", input: { ...CERT, body: { certificate: "base64" } } },
  { tool: "iotdps_certificate_generate_verification_code", input: CERT },
  { tool: "iotdps_certificate_verify", input: { ...CERT, body: { certificate: "base64" } } },
  { tool: "iotdps_get_keys_for_key_name", input: { ...SCOPE, keyName: "key1" } },
  { tool: "iotdps_list_keys", input: SCOPE },
  { tool: "iotdps_get_operation_result", input: { ...SCOPE, operationId: "op-1", asyncinfo: "1508265712453" } },
  { tool: "iotdps_list_valid_skus", input: SCOPE },
];

const stubFetch = (async (): Promise<Response> =>
  new Response("{}", { status: 200, headers: { "Content-Type": "application/json" } })) as unknown as typeof globalThis.fetch;

const tools = createTools({ fetch: stubFetch, baseDelayMs: 0, maxRetries: 0 });
const handlers = DISPATCHES.map((entry) => {
  const tool = tools.find((candidate) => candidate.name === entry.tool);
  if (!tool) {
    throw new Error(`bench dispatch target missing: ${entry.tool}`);
  }
  return { handler: tool.handler, input: entry.input };
});

async function dispatch(iterations: number): Promise<number> {
  let completed = 0;
  for (let i = 0; i < iterations; i++) {
    const entry = handlers[i % handlers.length];
    if (!entry) continue;
    await entry.handler(entry.input);
    completed += 1;
  }
  return completed;
}

await dispatch(WARMUP);

const started = performance.now();
const iterations = await dispatch(ITERATIONS);
const elapsedMs = performance.now() - started;
const opsPerSec = Math.round((iterations / Math.max(elapsedMs, 1)) * 1000);

console.log(JSON.stringify({ opsPerSec, iterations }));
