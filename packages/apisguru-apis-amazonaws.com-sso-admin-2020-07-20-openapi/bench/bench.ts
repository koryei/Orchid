/**
 * Deterministic micro-benchmark for the SSO Admin SDK and MCP dispatch paths.
 *
 * Every iteration performs a real SDK dispatch (method lookup, payload
 * validation, header building, URL resolution, JSON round-trip) against an
 * in-process fetch stub, plus a real MCP tool lookup and Zod validation, so the
 * printed throughput reflects actual work rather than a no-op loop.
 *
 * The last stdout line is JSON: {"opsPerSec": number, "iterations": number}.
 */
import { SsoAdminClient, type JsonObject } from "../src/client";
import { MCP_TOOLS, findTool, type McpTool } from "../src/mcp";

const ITERATIONS = 10_000;
const INSTANCE = "arn:aws:sso:::instance/ssoins-1234567890abcdef";
const PERMISSION_SET = "arn:aws:sso:::permissionSet/ssoins-1234567890abcdef/ps-1234567890abcdef";
const ACCOUNT = "123456789012";

const RESPONSE_BODY = JSON.stringify({
  AccountAssignments: [{ AccountId: ACCOUNT, PermissionSetArn: PERMISSION_SET }],
  NextToken: "cursor-2",
});

/** In-process fetch stub: no sockets, but a full Response object per call. */
const stubFetch = (async (): Promise<Response> =>
  new Response(RESPONSE_BODY, {
    status: 200,
    headers: { "Content-Type": "application/json" },
  })) as unknown as typeof globalThis.fetch;

const client = new SsoAdminClient({
  fetch: stubFetch,
  maxRetries: 0,
  headers: { "X-Amz-Security-Token": "bench-token" },
});

function requireTool(name: string): McpTool {
  const found = findTool(name);
  if (found === undefined) {
    throw new Error(`MCP tool missing: ${name}`);
  }
  return found;
}

const tool = requireTool("ListAccountAssignments");

const assignmentInput: JsonObject = {
  InstanceArn: INSTANCE,
  AccountId: ACCOUNT,
  PermissionSetArn: PERMISSION_SET,
  MaxResults: 10,
  NextToken: "cursor-1",
};

async function runIteration(): Promise<void> {
  const parsed = tool.inputSchema.safeParse(assignmentInput);
  if (!parsed.success) {
    throw new Error("benchmark input failed schema validation");
  }
  const response = await client.listAccountAssignments({
    InstanceArn: INSTANCE,
    AccountId: ACCOUNT,
    PermissionSetArn: PERMISSION_SET,
    MaxResults: 10,
    NextToken: "cursor-1",
  });
  if (response.NextToken !== "cursor-2") {
    throw new Error("benchmark dispatch returned an unexpected payload");
  }
}

async function main(): Promise<void> {
  // Warm up the JIT so the measured window is steady state.
  for (let index = 0; index < 500; index += 1) {
    await runIteration();
  }

  const started = performance.now();
  for (let index = 0; index < ITERATIONS; index += 1) {
    await runIteration();
  }
  const elapsedMs = performance.now() - started;
  const opsPerSec = Math.round((ITERATIONS / Math.max(elapsedMs, 0.001)) * 1000);

  console.log(
    JSON.stringify({ opsPerSec, iterations: ITERATIONS, tools: MCP_TOOLS.length, elapsedMs })
  );
}

await main();
