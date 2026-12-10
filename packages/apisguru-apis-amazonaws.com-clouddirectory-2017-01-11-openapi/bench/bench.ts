/**
 * Deterministic micro-benchmark for SDK/MCP dispatch throughput.
 *
 * Runs at least 10,000 real dispatches through a mock transport (no network)
 * and prints {"opsPerSec": number, "iterations": number} as its last line.
 */
import { CloudDirectoryClient, MCP_TOOLS, SDK_ENDPOINTS, callTool } from "../src/index";

const MIN_ITERATIONS = 10_000;
const DIRECTORY_ARN = "arn:aws:clouddirectory:us-east-1:123456789012:directory/Ab1Cd";

const respond = async (): Promise<Response> =>
  new Response(JSON.stringify({ Directories: [], Children: {}, Tags: [] }), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });
const fetchImpl = respond as unknown as typeof globalThis.fetch;

const client = new CloudDirectoryClient({
  baseUrl: "https://bench.test",
  fetch: fetchImpl,
  maxRetries: 0,
});

const toolNames = MCP_TOOLS.map((tool) => tool.name);
const endpointCount = SDK_ENDPOINTS.length;

async function runIterations(iterations: number): Promise<number> {
  let completed = 0;
  for (let i = 0; i < iterations; i += 1) {
    const toolName = toolNames[i % toolNames.length] ?? "ListDirectories";
    const tool = MCP_TOOLS.find((candidate) => candidate.name === toolName);
    if (tool === undefined) {
      continue;
    }
    const path = tool.path.split("#")[0] ?? tool.path;
    client.buildUrl(path, { MaxResults: (i % 7) + 1, NextToken: `token-${i % 11}` });
    const input = tool.inputSchema.safeParse({
      directoryArn: DIRECTORY_ARN,
      Name: `bench-${i % 13}`,
      NextToken: `token-${i % 11}`,
      MaxResults: (i % 7) + 1,
      ObjectReference: { Selector: "/root" },
      SchemaFacet: { FacetName: "bench" },
      AttributeNames: ["a"],
      TypedLinkSpecifier: {
        TypedLinkFacet: { SchemaArn: DIRECTORY_ARN, TypedLinkName: "friend" },
        SourceObjectReference: { Selector: "/a" },
        TargetObjectReference: { Selector: "/b" },
        IdentityAttributeValues: [],
      },
      AttributeUpdates: [],
    });
    if (input.success) {
      await tool.handler(input.data, client);
    } else {
      await callTool("ListDirectories", {}, client);
    }
    completed += 1;
  }
  return completed;
}

await runIterations(500);

const iterations = Math.max(MIN_ITERATIONS, endpointCount * 200);
const started = performance.now();
const completed = await runIterations(iterations);
const elapsedMs = performance.now() - started;
const opsPerSec = Math.round((completed / Math.max(elapsedMs, 0.001)) * 1000);

console.log(JSON.stringify({ opsPerSec, iterations: completed }));
