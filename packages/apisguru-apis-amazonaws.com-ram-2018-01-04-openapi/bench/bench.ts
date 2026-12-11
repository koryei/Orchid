/**
 * Deterministic micro-benchmark for the RAM SDK + MCP dispatch surface.
 *
 * Every iteration performs a real dispatch: an MCP tool handler validates its
 * input with the tool's Zod schema and then calls the corresponding SDK method,
 * which builds the URL, sends the request through the transport and parses the
 * response. The transport is an in-memory fetch mock so the numbers measure
 * client overhead rather than network latency.
 *
 * The last line of stdout is always JSON: {"opsPerSec": N, "iterations": M}.
 */
import { z } from "zod";
import { MCP_TOOLS } from "../src/mcp";
import { RamClient } from "../src/client";

const ROUNDS = 300;
const BODY = JSON.stringify({ resourceShares: [{ name: "bench", status: "ACTIVE" }] });

function benchFetch(): typeof globalThis.fetch {
  const impl = async (_input: string | URL | Request, init?: RequestInit): Promise<Response> => {
    if (init?.signal?.aborted === true) {
      throw new DOMException("The operation was aborted.", "AbortError");
    }
    return new Response(BODY, { status: 200, headers: { "Content-Type": "application/json" } });
  };
  return impl as typeof globalThis.fetch;
}

interface ZodDef {
  readonly typeName: string;
  readonly shape?: () => Record<string, z.ZodTypeAny>;
  readonly values?: readonly string[];
  readonly innerType?: z.ZodTypeAny;
}

/** Builds a minimal valid input for a tool schema by walking its Zod shape. */
function sampleFor(schema: z.ZodTypeAny): unknown {
  const def = (schema as unknown as { _def: ZodDef })._def;
  switch (def.typeName) {
    case "ZodOptional":
    case "ZodNullable":
    case "ZodDefault":
      return def.innerType === undefined ? undefined : sampleFor(def.innerType);
    case "ZodString":
      return "arn:aws:ram:us-east-1:123456789012:resource-share/bench";
    case "ZodNumber":
      return 1;
    case "ZodBoolean":
      return true;
    case "ZodEnum":
      return def.values?.[0];
    case "ZodArray":
      return [];
    case "ZodObject": {
      const shape = def.shape === undefined ? {} : def.shape();
      const out: Record<string, unknown> = {};
      for (const [key, value] of Object.entries(shape)) {
        const sample = sampleFor(value);
        if (sample !== undefined) {
          out[key] = sample;
        }
      }
      return out;
    }
    default:
      return undefined;
  }
}

const inputs = MCP_TOOLS.map((tool) => sampleFor(tool.inputSchema));
const client = new RamClient({ fetch: benchFetch(), maxRetries: 0, timeoutMs: 5_000 });

// Warm-up: compile every handler and schema path once before timing.
for (let index = 0; index < MCP_TOOLS.length; index += 1) {
  await MCP_TOOLS[index]?.handler(inputs[index] ?? {}, client);
}

let iterations = 0;
const started = performance.now();
for (let round = 0; round < ROUNDS; round += 1) {
  for (let index = 0; index < MCP_TOOLS.length; index += 1) {
    await MCP_TOOLS[index]?.handler(inputs[index] ?? {}, client);
    iterations += 1;
  }
}
const elapsedMs = performance.now() - started;
const opsPerSec = Math.round(iterations / (elapsedMs / 1000));

console.log(JSON.stringify({ opsPerSec, iterations }));
