/**
 * Deterministic micro-benchmark: dispatches real SDK calls and real MCP tool
 * handlers through an in-memory fetch, then prints the measured throughput as
 * the last line in the required JSON shape.
 */
import { createClient } from "../src/client";
import { createMcpTools } from "../src/mcp";

const SERVICE_SID = "IS00000000000000000000000000000000";
const CHANNEL_SID = "CH00000000000000000000000000000000";

const PAYLOAD = JSON.stringify({ sid: SERVICE_SID, messages: [], meta: { page: 0, page_size: 50 } });

const fastFetch = (async (): Promise<Response> =>
  new Response(PAYLOAD, { status: 200, headers: { "Content-Type": "application/json" } })) as typeof globalThis.fetch;

const config = { baseUrl: "https://ip-messaging.twilio.com", accountSid: "AC1", authToken: "tok", fetch: fastFetch };

const client = createClient(config);
const tools = createMcpTools(config);

function tool(name: string) {
  const found = tools.find((candidate) => candidate.name === name);
  if (found === undefined) throw new Error(`missing tool ${name}`);
  return found;
}

const fetchService = tool("FetchService");
const listMessage = tool("ListMessage");
const createMessage = tool("CreateMessage");

const ITERATIONS = 12_000;

async function workload(index: number): Promise<void> {
  const step = index % 5;
  if (step === 0) await client.fetchService(SERVICE_SID);
  else if (step === 1) await client.listMessages(SERVICE_SID, CHANNEL_SID, { order: "desc", pageSize: 20 });
  else if (step === 2) await fetchService.handler({ sid: SERVICE_SID });
  else if (step === 3) await listMessage.handler({ serviceSid: SERVICE_SID, channelSid: CHANNEL_SID, pageSize: 10 });
  else await createMessage.handler({ serviceSid: SERVICE_SID, channelSid: CHANNEL_SID, body: "bench" });
}

async function main(): Promise<void> {
  for (let warmup = 0; warmup < 500; warmup++) await workload(warmup);
  const started = performance.now();
  for (let index = 0; index < ITERATIONS; index++) await workload(index);
  const elapsedMs = performance.now() - started;
  const opsPerSec = Math.round((ITERATIONS / elapsedMs) * 1000);
  console.log(JSON.stringify({ opsPerSec, iterations: ITERATIONS }));
}

await main();
