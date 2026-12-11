/**
 * Deterministic micro-benchmark for SDK and MCP dispatch.
 *
 * Runs at least 10000 real dispatches (SDK transport round trips against an
 * in-process mock fetch plus MCP tool schema validation) and one MCP tool
 * handler call, then prints the measured throughput as the last output line.
 */
import { VerifiedPermissionsClient, type IsAuthorizedRequest } from "../src/client";
import { MCP_TOOLS, callTool } from "../src/mcp";

const ITERATIONS = 10000;

const responseBody = JSON.stringify({
  decision: "ALLOW",
  determiningPolicies: [{ policyId: "SPEXAMPLEabcdefg111111" }],
  errors: [],
});

let dispatched = 0;

const mockFetch = async (): Promise<Response> => {
  dispatched += 1;
  return new Response(responseBody, {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });
};

const client = new VerifiedPermissionsClient({
  fetch: mockFetch as unknown as typeof globalThis.fetch,
  maxRetries: 0,
});

const AUTHORIZED_INPUT: IsAuthorizedRequest = {
  policyStoreId: "PSEXAMPLEabcdefg111111",
  principal: { entityType: "User", entityId: "alice" },
  action: { actionType: "Action", actionId: "readPhoto" },
  resource: { entityType: "Photo", entityId: "VacationPhoto94.jpg" },
};

const TOOL_COUNT = MCP_TOOLS.length;

async function run(): Promise<void> {
  const started = performance.now();
  for (let i = 0; i < ITERATIONS; i += 1) {
    const result = await client.isAuthorized(AUTHORIZED_INPUT);
    if (result.decision !== "ALLOW") {
      throw new Error("unexpected decision from the benchmark mock");
    }
    const tool = MCP_TOOLS[i % TOOL_COUNT];
    if (tool === undefined) {
      throw new Error("no MCP tool available for the benchmark");
    }
    const parsed = tool.inputSchema.safeParse({ policyStoreId: "PSEXAMPLEabcdefg111111" });
    if (typeof parsed.success !== "boolean") {
      throw new Error("MCP schema did not return a parse result");
    }
  }
  await callTool("IsAuthorized", AUTHORIZED_INPUT, client);
  const elapsedMs = performance.now() - started;
  const iterations = ITERATIONS + 1;
  const opsPerSec = Math.round((iterations / elapsedMs) * 1000);
  if (dispatched !== iterations) {
    throw new Error(`expected ${iterations} dispatches, saw ${dispatched}`);
  }
  console.log(JSON.stringify({ opsPerSec, iterations }));
}

await run();
