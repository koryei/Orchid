/**
 * Deterministic micro-benchmark over real SDK dispatch and MCP tool dispatch.
 *
 * Every iteration performs one full SDK request (URL build, header
 * sanitisation, retry loop, response decode) against an in-process fetch stub,
 * alternating with one MCP tool dispatch (Zod validation + handler wiring).
 * The last line of stdout is the machine-readable metric line.
 */
import { LookoutVisionClient, type FetchLike } from "../src/client";
import { createMcpServer } from "../src/mcp";

const ITERATIONS = 12_000;

const payload = JSON.stringify({
  Projects: [{ ProjectName: "edge-project", ProjectArn: "arn:aws:lookoutvision:us-east-1:1:project/p" }],
  NextToken: "n1",
});

const stubFetch: FetchLike = async () =>
  new Response(payload, { status: 200, headers: { "Content-Type": "application/json" } });

const client = new LookoutVisionClient({ fetch: stubFetch, baseUrl: "https://bench.example.test" });
const mcp = createMcpServer(client);

const toolInput = { maxResults: 5 };

async function run(): Promise<number> {
  let completed = 0;
  const started = performance.now();
  for (let index = 0; index < ITERATIONS; index += 1) {
    const listed = await client.listProjects({ maxResults: index % 100 });
    if (listed.NextToken !== "n1") {
      throw new Error("unexpected SDK payload");
    }
    const tool = await mcp.callTool("list_projects", toolInput);
    if (tool.isError === true) {
      throw new Error("unexpected MCP error result");
    }
    completed += 2;
  }
  const elapsedMs = performance.now() - started;
  return Math.round((completed / Math.max(elapsedMs, 0.001)) * 1000);
}

const opsPerSec = await run();
console.log(JSON.stringify({ opsPerSec, iterations: ITERATIONS * 2 }));
