/**
 * Deterministic micro-benchmark for the MGN SDK and MCP dispatch layer.
 *
 * Every iteration performs a real end-to-end dispatch: an MCP tool validates
 * its input with its Zod schema, calls the SDK client, the client builds the
 * request URL, signs it, and the in-memory transport returns a canned
 * response that the client parses. No network access is involved.
 *
 * Prints `{"opsPerSec": number, "iterations": number}` as the last line.
 */
import { MgnClient } from "../src/client";
import { MCP_TOOLS, callTool } from "../src/mcp";
import { dispatchInput } from "./inputs";

const WARMUP_ITERATIONS = 1_000;
const MIN_ITERATIONS = 10_000;
const ITERATIONS_PER_TOOL = 200;

const RESPONSE_BODY = JSON.stringify({
  sourceServerID: "s-1234567890abcdef0",
  applicationID: "app-1234567890abcdef0",
  waveID: "wave-1234567890abcdef0",
  tags: { env: "bench" },
});

/** Canned transport: no I/O, no timers, no randomness. */
const transport = (async (_input: string | URL | Request, _init?: RequestInit): Promise<Response> =>
  new Response(RESPONSE_BODY, {
    status: 200,
    headers: { "Content-Type": "application/json" },
  })) as typeof globalThis.fetch;

interface Dispatch {
  readonly name: string;
  readonly input: ReturnType<typeof dispatchInput>;
}

/** One dispatch per MCP tool, with inputs pre-resolved outside the hot loop. */
const dispatches: Dispatch[] = MCP_TOOLS.map((tool) => ({
  name: tool.name,
  input: dispatchInput(tool.name),
}));

async function runIterations(client: MgnClient, count: number): Promise<void> {
  for (let i = 0; i < count; i += 1) {
    const dispatch = dispatches[i % dispatches.length];
    if (dispatch === undefined) {
      return;
    }
    await callTool(dispatch.name, dispatch.input, client);
  }
}

async function main(): Promise<void> {
  if (dispatches.length === 0) {
    throw new Error("no MCP tools to dispatch");
  }
  const client = new MgnClient({ fetch: transport, maxRetries: 0 });

  await runIterations(client, WARMUP_ITERATIONS);

  const iterations = Math.max(MIN_ITERATIONS, dispatches.length * ITERATIONS_PER_TOOL);
  const startedAt = performance.now();
  await runIterations(client, iterations);
  const elapsedMs = performance.now() - startedAt;
  const opsPerSec = Math.round((iterations / elapsedMs) * 1000);

  console.log(JSON.stringify({ opsPerSec, iterations }));
}

await main();
