/**
 * Deterministic micro-benchmark for the SDK transport and MCP dispatch path.
 *
 * Each iteration resolves a templated URL, validates an MCP tool's strict Zod
 * input schema and dispatches the tool handler through the SDK against an
 * in-memory mock transport, so the measured work is the real request pipeline
 * (URL building, schema parsing, header assembly, body serialization, JSON
 * decoding) without any network I/O.
 *
 * Prints `{"opsPerSec": number, "iterations": number}` on the last line.
 */
import { DirectoryClient, buildUrl } from "../src/client";
import { MCP_TOOLS_BY_NAME, callMcpTool } from "../src/mcp";

const ITERATIONS = 20000;

const PAYLOAD = JSON.stringify({ kind: "admin#directory#user", id: "u1", primaryEmail: "u1@example.com" });

const fetchImpl = async (): Promise<Response> =>
  new Response(PAYLOAD, { status: 200, headers: { "Content-Type": "application/json" } });

async function run(): Promise<number> {
  const client = new DirectoryClient({
    baseUrl: "https://admin.googleapis.com",
    token: "bench-token",
    fetch: fetchImpl as typeof globalThis.fetch,
    maxRetries: 0,
  });
  const args = { userKey: "u1", projection: "full" };
  let completed = 0;
  for (let i = 0; i < ITERATIONS; i++) {
    buildUrl("https://admin.googleapis.com", "/admin/directory/v1/users/{userKey}", { userKey: "u1" }, {
      projection: "full",
    });
    const tool = MCP_TOOLS_BY_NAME.get("users_get");
    if (tool) {
      tool.inputSchema.parse(args);
    }
    await callMcpTool("users_get", args, client);
    completed += 1;
  }
  return completed;
}

const start = performance.now();
const iterations = await run();
const elapsedMs = performance.now() - start;
const opsPerSec = Math.round((iterations / elapsedMs) * 1000);

console.log(JSON.stringify({ opsPerSec, iterations }));
