/**
 * Deterministic micro-benchmark for the AppConfig SDK and MCP server.
 *
 * Every iteration performs one real SDK dispatch (`getApplication`) and one
 * real MCP tool dispatch (`get_application`) against an in-memory stateful
 * mock transport, so the numbers reflect parsing, path encoding, header
 * building, Zod validation and handler wiring - not network latency.
 *
 * Prints `{"opsPerSec": number, "iterations": number}` as the last line.
 */
import { AppConfigClient, type FetchLike } from "../src/client";
import { createMcpServer } from "../src/mcp";

const ITERATIONS = 12_000;

const application = { Id: "abc1234", Name: "Example-Application" };

const mockFetch: FetchLike = async (input) => {
  const url = new URL(input instanceof Request ? input.url : String(input));
  const id = url.pathname.split("/").at(-1) ?? "";
  return new Response(JSON.stringify({ ...application, Id: decodeURIComponent(id) }), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });
};

async function main(): Promise<void> {
  const client = new AppConfigClient({ fetch: mockFetch, maxRetries: 0 });
  const server = createMcpServer(client);

  for (let i = 0; i < 200; i += 1) {
    await client.getApplication({ ApplicationId: application.Id });
    await server.callTool("get_application", { ApplicationId: application.Id });
  }

  let operations = 0;
  const started = performance.now();
  for (let i = 0; i < ITERATIONS; i += 1) {
    const pathParams = { ApplicationId: `app${i}` };
    const sdkResult = await client.getApplication(pathParams);
    if (sdkResult.Id !== `app${i}`) {
      throw new Error("SDK dispatch returned the wrong application");
    }
    operations += 1;
    const toolResult = await server.callTool("get_application", pathParams);
    if (toolResult.isError === true) {
      throw new Error("MCP dispatch failed");
    }
    operations += 1;
  }
  const elapsedMs = performance.now() - started;

  process.stdout.write(
    `${JSON.stringify({
      opsPerSec: Math.round((operations / elapsedMs) * 1000),
      iterations: operations,
    })}\n`
  );
}

await main();
