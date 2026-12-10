import { WisdomClient, type FetchLike } from "../src/client";
import { createMcpServer } from "../src/mcp";

const ITERATIONS = 10_000;

const assistantId = "8f4b2c1d-1234-4abc-9def-0123456789ab";
const resourceArn = `arn:aws:wisdom:us-east-1:123456789012:assistant/${assistantId}`;

function response(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

const fetchImpl: FetchLike = async () => response({ tags: { env: "bench" } });

async function main(): Promise<void> {
  const client = new WisdomClient({ fetch: fetchImpl, maxRetries: 0 });
  const server = createMcpServer(client);

  const sdkInput = { resourceArn };
  const mcpInput = { resourceArn };

  for (let i = 0; i < 100; i += 1) {
    await client.listTagsForResource(sdkInput);
    await server.callTool("list_tags_for_resource", mcpInput);
  }

  const started = performance.now();
  for (let i = 0; i < ITERATIONS; i += 1) {
    await client.listTagsForResource(sdkInput);
    await server.callTool("list_tags_for_resource", mcpInput);
  }
  const elapsedMs = performance.now() - started;
  const ops = ITERATIONS * 2;
  const opsPerSec = Math.round((ops / Math.max(elapsedMs, 0.001)) * 1000);
  const iterations = ITERATIONS;

  console.log(JSON.stringify({ opsPerSec, iterations }));
}

await main();
