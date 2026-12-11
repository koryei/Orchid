/**
 * Deterministic dispatch benchmark for the SDK and MCP layers.
 *
 * Every iteration performs two real dispatches against an in-process fetch
 * stub: one typed SDK call (route resolution, path/query split, URL building,
 * header and body guards, response parsing) and one MCP tool invocation (input
 * hardening, Zod schema parse, handler dispatch). No network is involved, so
 * the reported ops/sec is stable across hosts.
 */
import { AccessAnalyzerClient } from "../src/client";
import { findTool } from "../src/mcp";

const ITERATIONS = 10_000;

const ANALYZER_ARN = "arn:aws:access-analyzer:us-east-1:123456789012:analyzer/a1";
const RESOURCE_ARN = "arn:aws:s3:::bench-bucket";

const stubFetch: typeof globalThis.fetch = async (input) => {
  const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
  const body = url.includes("/finding")
    ? { findings: [{ id: "f-1", status: "ACTIVE" }], nextToken: "t2" }
    : { tags: { env: "bench" } };
  return new Response(JSON.stringify(body), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });
};

const client = new AccessAnalyzerClient({ fetch: stubFetch, maxRetries: 0 });
const listFindingsTool = findTool("ListFindings");
const listTagsTool = findTool("ListTagsForResource");

if (listFindingsTool === undefined || listTagsTool === undefined) {
  throw new Error("bench requires the ListFindings and ListTagsForResource tools");
}

/** One SDK dispatch plus one MCP dispatch. */
async function iteration(index: number): Promise<void> {
  const findings = await client.listFindings({
    analyzerArn: ANALYZER_ARN,
    maxResults: 10,
    nextToken: `t-${index % 7}`,
  });
  if (findings.findings.length !== 1) {
    throw new Error("unexpected SDK response");
  }

  const parsed = listFindingsTool?.inputSchema.safeParse({
    analyzerArn: ANALYZER_ARN,
    maxResults: 10,
  });
  if (parsed === undefined || !parsed.success) {
    throw new Error("unexpected MCP schema result");
  }
  await listFindingsTool?.handler(parsed.data, client);

  const tags = await listTagsTool?.handler({ resourceArn: RESOURCE_ARN }, client);
  if ((tags as { tags?: Record<string, string> }).tags?.env !== "bench") {
    throw new Error("unexpected MCP handler response");
  }
}

const started = performance.now();
for (let index = 0; index < ITERATIONS; index += 1) {
  await iteration(index);
}
const elapsedMs = performance.now() - started;

const opsPerSec = Math.round((ITERATIONS / elapsedMs) * 1000);
console.log(JSON.stringify({ opsPerSec, iterations: ITERATIONS }));
