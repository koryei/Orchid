/**
 * Deterministic micro-benchmark for SDK request dispatch and MCP tool dispatch.
 *
 * Every iteration performs real work: URL resolution, path expansion, query
 * encoding, header validation, payload sanitisation, JSON serialisation, a
 * stateful in-memory mock HTTP round-trip with a 429 retry, response parsing,
 * and (for the MCP half) strict Zod schema validation plus handler execution.
 *
 * Prints one JSON line: {"opsPerSec": N, "iterations": M}.
 */
import { SecurityHubClient, type JsonObject } from "../src/client";
import { findTool } from "../src/mcp";

const ITERATIONS = 12_000;
const WARMUP = 1_000;
const BASE = "https://securityhub.us-east-1.amazonaws.com";
const RESOURCE_ARN = "arn:aws:securityhub:us-east-1:123456789012:hub/default";

/** Stateful mock transport: every third call is throttled with Retry-After. */
function makeFetch(): { fetch: typeof globalThis.fetch; served: number } {
  const state = { served: 0 };
  const impl = async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
    const url =
      typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    if (!url.startsWith(BASE)) {
      throw new Error(`unexpected origin: ${url}`);
    }
    if (init?.body !== undefined && typeof init.body !== "string") {
      throw new Error("expected a serialised JSON body");
    }
    state.served += 1;
    if (state.served % 3 === 0) {
      return new Response('{"message":"throttled"}', {
        status: 429,
        headers: { "Content-Type": "application/json", "Retry-After": "0" },
      });
    }
    return new Response(JSON.stringify({ Tags: { env: "prod" }, served: state.served }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  };
  return { fetch: impl as typeof globalThis.fetch, served: 0 };
}

const transport = makeFetch();
const client = new SecurityHubClient({ fetch: transport.fetch, maxRetries: 1, headers: { "X-Bench": "1" } });
const tool = findTool("TagResource");
if (tool === undefined) {
  throw new Error("TagResource tool is missing");
}
const toolInput: JsonObject = { ResourceArn: RESOURCE_ARN, body: { Tags: { env: "prod" } } };

async function iteration(): Promise<void> {
  const res = await client.tagResource(RESOURCE_ARN, { Tags: { env: "prod" } });
  if (res.Tags === undefined) {
    throw new Error("expected a Tags payload");
  }
  const parsed = tool.inputSchema.safeParse(toolInput);
  if (!parsed.success) {
    throw new Error("benchmark input failed schema validation");
  }
  const dispatched = await tool.handler(toolInput, client);
  if ((dispatched as JsonObject).served === undefined) {
    throw new Error("expected an MCP dispatch payload");
  }
}

async function run(count: number): Promise<void> {
  for (let index = 0; index < count; index += 1) {
    await iteration();
  }
}

await run(WARMUP);

const started = performance.now();
await run(ITERATIONS);
const elapsedMs = performance.now() - started;

const opsPerSec = Math.round((ITERATIONS / elapsedMs) * 1000);
console.log(JSON.stringify({ opsPerSec, iterations: ITERATIONS }));
