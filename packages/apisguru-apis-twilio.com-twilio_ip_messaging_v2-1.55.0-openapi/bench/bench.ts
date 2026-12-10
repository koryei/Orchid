/**
 * Deterministic micro-benchmark for the IP Messaging SDK and MCP dispatch path.
 *
 * Each iteration performs one real SDK request (through a stateful in-memory
 * mock transport) and one real MCP tool dispatch, then prints machine-readable
 * metrics on the last line: `{"opsPerSec": number, "iterations": number}`.
 */
import { MCP_TOOLS, createClient, createMcpServer } from "../src/index";
import type { IpMessagingClient } from "../src/index";

const ITERATIONS = 12_000;
const WARMUP = 500;

const serviceSid = "IS00000000000000000000000000000001";
const channelSid = "CH00000000000000000000000000000001";

const payload = JSON.stringify({ messages: [{ sid: "IM1", body: "hi" }], meta: { page: 0, page_size: 1 } });

const fetchMock = async (): Promise<Response> =>
  new Response(payload, { status: 200, headers: { "Content-Type": "application/json" } });

const client: IpMessagingClient = createClient({
  baseUrl: "https://ip-messaging.example.test",
  fetch: fetchMock as unknown as typeof globalThis.fetch,
  accountSid: "AC00000000000000000000000000000001",
  authToken: "bench-token",
  maxRetries: 0,
});

const server = createMcpServer(client);
const listMessage = MCP_TOOLS.find((tool) => tool.name === "list_message");
if (!listMessage) {
  throw new Error("list_message tool is missing");
}

const args = { ServiceSid: serviceSid, ChannelSid: channelSid, Order: "desc", PageSize: 10 } as const;

async function dispatchOnce(): Promise<void> {
  const page = await client.listMessages(serviceSid, channelSid, { Order: "desc", PageSize: 10 });
  if (!page.messages) {
    throw new Error("benchmark response was not decoded");
  }
  const result = await server.callTool("list_message", args);
  if (!result) {
    throw new Error("benchmark MCP dispatch returned nothing");
  }
}

async function run(iterations: number): Promise<void> {
  for (let i = 0; i < iterations; i += 1) {
    await dispatchOnce();
  }
}

await run(WARMUP);

const started = performance.now();
await run(ITERATIONS);
const elapsedMs = performance.now() - started;

const opsPerSec = elapsedMs > 0 ? Math.round((ITERATIONS / elapsedMs) * 1000) : ITERATIONS * 1000;

console.log(JSON.stringify({ opsPerSec, iterations: ITERATIONS }));
