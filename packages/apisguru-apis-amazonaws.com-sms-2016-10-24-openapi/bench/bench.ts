/**
 * Dispatch benchmark for the AWS Server Migration Service SDK and MCP server.
 *
 * Both loops run fully offline against an in-process fetch stub, so the numbers
 * measure request building, header assembly, JSON encoding/decoding and MCP
 * schema validation rather than network latency.
 */
import { SmsClient } from "../src/client";
import { MCP_TOOLS } from "../src/mcp";

const ITERATIONS = 10_000;

const start = performance.now();
let iterations = 0;

async function runSdk(): Promise<void> {
  const client = new SmsClient({
    baseUrl: "https://sms.us-east-1.amazonaws.com",
    maxRetries: 0,
    fetch: (async () =>
      new Response(JSON.stringify({ connectorList: [{ connectorId: "c-1" }] }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      })) as typeof globalThis.fetch,
  });
  while (iterations < ITERATIONS) {
    await client.getConnectors({ maxResults: 10, nextToken: "page-1" });
    await client.createApp({ name: "bench", tags: [{ key: "env", value: "bench" }] });
    iterations += 2;
  }
}

async function runMcp(): Promise<void> {
  const client = new SmsClient({
    baseUrl: "https://sms.us-east-1.amazonaws.com",
    maxRetries: 0,
    fetch: (async () => new Response("{}", { status: 200 })) as typeof globalThis.fetch,
  });
  const tool = MCP_TOOLS.find((entry) => entry.name === "GetConnectors");
  if (tool === undefined) {
    throw new Error("GetConnectors tool is missing");
  }
  let done = 0;
  while (done < ITERATIONS) {
    const parsed = tool.inputSchema.safeParse({ maxResults: 10, nextToken: "page-1" });
    if (!parsed.success) {
      throw new Error("bench input failed schema validation");
    }
    await tool.handler({ maxResults: 10, nextToken: "page-1" }, client);
    done += 1;
  }
}

await runSdk();
await runMcp();

const elapsedMs = performance.now() - start;
const opsPerSec = Math.round((iterations * 2 * 1000) / elapsedMs);
console.log(JSON.stringify({ opsPerSec, iterations: iterations * 2 }));
