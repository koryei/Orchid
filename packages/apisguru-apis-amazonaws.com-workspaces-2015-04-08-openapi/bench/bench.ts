/**
 * Deterministic micro-benchmark for the WorkSpaces SDK and MCP dispatch path.
 *
 * Every iteration performs a real SDK round trip (URL construction, header
 * assembly, JSON encode/decode) and a real MCP tool invocation against an
 * in-process fetch stub, so the number reflects the full dispatch cost and
 * not a synthetic loop. The last line of stdout is machine readable.
 */
import { WorkspacesClient, type JsonObject } from "../src/client";
import { findTool } from "../src/mcp";

const ITERATIONS = 10_000;
const WARMUP = 1_000;

const RESPONSE_BODY = JSON.stringify({
  Workspaces: [{ WorkspaceId: "ws-0123456789abcdef0", State: "AVAILABLE" }],
  NextToken: "tok-next",
});

const fetchStub = (async (): Promise<Response> =>
  new Response(RESPONSE_BODY, {
    status: 200,
    headers: { "Content-Type": "application/x-amz-json-1.1" },
  })) as typeof globalThis.fetch;

const client = new WorkspacesClient({ fetch: fetchStub, baseUrl: "https://workspaces.us-east-1.amazonaws.com" });
const tool = findTool("DescribeWorkspaces");

async function oneIteration(): Promise<void> {
  const listed = await client.describeWorkspaces({ Limit: 5, NextToken: "tok-1" });
  if (listed.NextToken !== "tok-next") {
    throw new Error("unexpected SDK response");
  }
  if (tool === undefined) {
    throw new Error("missing MCP tool");
  }
  const viaMcp = (await tool.handler({ Limit: 5 }, client)) as JsonObject;
  if (viaMcp.NextToken !== "tok-next") {
    throw new Error("unexpected MCP response");
  }
}

async function main(): Promise<void> {
  for (let i = 0; i < WARMUP; i += 1) {
    await oneIteration();
  }
  const started = performance.now();
  for (let i = 0; i < ITERATIONS; i += 1) {
    await oneIteration();
  }
  const elapsedMs = performance.now() - started;
  const opsPerSec = Math.round((ITERATIONS / elapsedMs) * 1000);
  console.log(JSON.stringify({ opsPerSec, iterations: ITERATIONS }));
}

await main();
