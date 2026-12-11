/**
 * Deterministic micro-benchmark for the Inspector SDK and MCP dispatch layer.
 *
 * Runs real dispatch iterations (no sleeps, no network) and prints a single
 * JSON line: {"opsPerSec": number, "iterations": number}.
 */
import { InspectorClient } from "../src/client";
import { MCP_TOOLS, findTool } from "../src/mcp";

const ITERATIONS = 12_000;

const TARGET_ARN = "arn:aws:inspector:us-east-1:123456789012:target/0-abc";
const RUN_ARN = "arn:aws:inspector:us-east-1:123456789012:target/0-abc/template/0-def/run/0-ghi";

/** A fetch that answers instantly with a small AWS JSON payload. */
function instantFetch(): typeof globalThis.fetch {
  const body = JSON.stringify({ assessmentRunArn: RUN_ARN, valid: true });
  return ((_input: string | URL | Request, _init?: RequestInit) =>
    Promise.resolve(
      new Response(body, { status: 200, headers: { "Content-Type": "application/json" } })
    )) as typeof globalThis.fetch;
}

async function runIterations(iterations: number): Promise<void> {
  const client = new InspectorClient({ fetch: instantFetch(), maxRetries: 0 });
  const tool = findTool("StartAssessmentRun");
  if (tool === undefined) {
    throw new Error("StartAssessmentRun tool missing");
  }
  const input = { assessmentTemplateArn: TARGET_ARN };

  for (let i = 0; i < iterations; i += 1) {
    await client.startAssessmentRun(input);
    if (i % 4 === 0) {
      await client.describeCrossAccountAccessRole();
    }
    if (i % 8 === 0) {
      const parsed = tool.inputSchema.safeParse(input);
      if (!parsed.success) {
        throw new Error("benchmark input failed schema validation");
      }
    }
  }
}

async function main(): Promise<void> {
  // Warm up so the first measured batch is not dominated by JIT compilation.
  await runIterations(500);
  const started = performance.now();
  await runIterations(ITERATIONS);
  const elapsedMs = performance.now() - started;
  const opsPerSec = elapsedMs > 0 ? Math.round((ITERATIONS / elapsedMs) * 1000) : ITERATIONS;
  const toolCount = MCP_TOOLS.length;
  if (toolCount === 0) {
    throw new Error("no MCP tools registered");
  }
  console.log(JSON.stringify({ opsPerSec, iterations: ITERATIONS }));
}

await main();
