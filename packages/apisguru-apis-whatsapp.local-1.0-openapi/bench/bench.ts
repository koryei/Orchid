/**
 * Deterministic micro-benchmark for the SDK transport and MCP dispatch.
 *
 * The fetch implementation is a pure in-memory responder, so the numbers only
 * measure Orchid's own URL building, header assembly, body sanitising, retry
 * loop, JSON decoding and MCP schema validation. The last line is always
 * `{"opsPerSec": N, "iterations": M}`.
 */
import { WhatsAppClient } from "../src/client";
import { MCP_TOOLS_BY_NAME } from "../src/mcp";
import type { McpTool } from "../src/mcp";

const ITERATIONS = 20000;

const jsonBody = JSON.stringify({ messages: [{ id: "m-1" }], groups: [{ id: "g-1" }], ok: true });

const fetchImpl = (async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
  const url = String(input);
  if (url.includes("/icon")) {
    return new Response(new Uint8Array([1, 2, 3]), { status: 200, headers: { "Content-Type": "image/png" } });
  }
  if (init?.method === "DELETE") {
    return new Response(null, { status: 204 });
  }
  return new Response(jsonBody, { status: 200, headers: { "Content-Type": "application/json" } });
}) as typeof globalThis.fetch;

const client = new WhatsAppClient({
  baseUrl: "http://whatsapp.local",
  token: "bench-token",
  fetch: fetchImpl,
  maxRetries: 0,
});

function tool(name: string): McpTool {
  const found = MCP_TOOLS_BY_NAME.get(name);
  if (!found) {
    throw new Error(`benchmark requires the ${name} MCP tool`);
  }
  return found;
}

const getGroups = tool("get_all_groups");
const getUser = tool("get_user");

const userArgs = { UserUsername: "admin" };

async function run(): Promise<void> {
  const started = performance.now();
  for (let i = 0; i < ITERATIONS; i++) {
    await client.getAllGroups();
    await client.getUser("admin");
    await client.deleteMedia("m-1");
    await client.getGroupIconBinary("g-1");
    await getGroups.handler({}, client);
    await getUser.handler(userArgs, client);
  }
  const elapsedMs = performance.now() - started;
  const dispatches = ITERATIONS * 6;
  const opsPerSec = Math.round((dispatches / elapsedMs) * 1000);
  console.log(JSON.stringify({ opsPerSec, iterations: dispatches }));
}

await run();
