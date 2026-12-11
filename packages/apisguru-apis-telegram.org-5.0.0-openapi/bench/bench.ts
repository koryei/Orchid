/**
 * Deterministic micro-benchmark for the Telegram SDK and MCP dispatch path.
 *
 * Every dispatch is a real call through {@link TelegramClient} against an
 * in-memory `fetch` stub (no sockets) and, for the MCP half, a real
 * `callMcpTool` invocation with Zod validation. The last printed line is the
 * machine-readable metric: `{"opsPerSec": N, "iterations": M}`.
 */
import { TelegramClient, SDK_ENDPOINTS } from "../src/client";
import { callMcpTool } from "../src/mcp";

const TOKEN = "123456:ABC-DEF1234ghIkl-zyx57W2v1u123ew11";
const ITERATIONS = 12_000;
const WARMUP = 500;

/** In-memory transport: answers every request with a valid Bot API envelope. */
const fetchStub = (async (_input: RequestInfo | URL, init?: RequestInit) => {
  const raw = typeof init?.body === "string" ? init.body : "{}";
  const parsed = raw.length > 0 ? (JSON.parse(raw) as Record<string, unknown>) : {};
  const result = { id: 1, is_bot: true, first_name: "Orchid", fields: Object.keys(parsed).length };
  return new Response(JSON.stringify({ ok: true, result }), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });
}) as typeof globalThis.fetch;

const client = new TelegramClient({ token: TOKEN, fetch: fetchStub, maxRetries: 0 });

if (SDK_ENDPOINTS.length === 0) {
  throw new Error("SDK_ENDPOINTS must not be empty");
}

/** One dispatch = SDK transport call for a real endpoint row + MCP tool dispatch. */
async function dispatch(index: number): Promise<void> {
  const endpoint = SDK_ENDPOINTS[index % SDK_ENDPOINTS.length];
  if (!endpoint) {
    throw new Error("SDK_ENDPOINTS row missing");
  }
  await client.call<unknown>(endpoint.operationId, { chat_id: 1 });
  await callMcpTool("send_message", { chat_id: 1, text: `tick ${index}` }, client);
}

async function run(iterations: number): Promise<void> {
  for (let index = 0; index < iterations; index += 1) {
    await dispatch(index);
  }
}

await run(WARMUP);

const started = performance.now();
await run(ITERATIONS);
const elapsedMs = performance.now() - started;
const opsPerSec = Math.round((ITERATIONS / elapsedMs) * 1000);

console.log(JSON.stringify({ opsPerSec, iterations: ITERATIONS }));
