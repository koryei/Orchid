/**
 * Semantic MCP server of the Authorized Buyers Marketplace API: the input
 * budget guard that runs before any Zod schema sees untrusted tool input.
 */
import { z } from "zod";
import { byteLength } from "./http";

/** Text content block returned by an MCP tool handler. */
export interface McpTextContent {
  readonly type: "text";
  readonly text: string;
}

/** Result envelope returned by an MCP tool handler. */
export interface McpToolResult {
  readonly content: readonly McpTextContent[];
  readonly isError?: boolean;
}

/** A semantic MCP tool bound to one OpenAPI operation. */
export interface McpTool<Schema extends z.ZodTypeAny = z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: Schema;
  readonly handler: (input: unknown) => Promise<McpToolResult>;
}

/** Semantic MCP server exposing every operation of the Marketplace API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

export const SERVER_NAME = "apisguru-apis-googleapis.com-authorizedbuyersmarketplace-v1-openapi";
export const SERVER_VERSION = "0.0.1";

/* ------------------------------------------------------------------ */
/* Input budget guards (ReDoS / oversized / deep-nesting denial of service) */
/* ------------------------------------------------------------------ */

/** Maximum serialized MCP tool input accepted before Zod runs. */
export const MAX_MCP_INPUT_BYTES = 256_000;
/** Maximum JSON nesting depth accepted by MCP tool schemas. */
export const MAX_MCP_INPUT_DEPTH = 16;
/** Maximum number of nodes accepted by MCP tool schemas. */
export const MAX_MCP_INPUT_NODES = 20_000;

const BLOCKED_KEYS = new Set(["__proto__", "constructor", "prototype"]);

/** Counters threaded through the single budget walk. */
interface Budget {
  nodes: number;
  /** Lower bound of the serialized JSON length, accumulated while walking. */
  size: number;
}

function walkBudget(value: unknown, depth: number, budget: Budget): void {
  budget.nodes += 1;
  if (budget.nodes > MAX_MCP_INPUT_NODES) {
    throw new Error("MCP input exceeds node budget");
  }
  if (depth > MAX_MCP_INPUT_DEPTH) {
    throw new Error("MCP input exceeds nesting budget");
  }
  if (typeof value === "string") {
    budget.size += value.length;
    return;
  }
  if (Array.isArray(value)) {
    for (const item of value) {
      walkBudget(item, depth + 1, budget);
    }
    return;
  }
  if (value !== null && typeof value === "object") {
    const record = value as Record<string, unknown>;
    for (const key of Object.keys(record)) {
      if (BLOCKED_KEYS.has(key)) {
        throw new Error(`Blocked prototype-polluting key: ${key}`);
      }
      budget.size += key.length;
      walkBudget(record[key], depth + 1, budget);
    }
  }
}

/**
 * Fail fast on hostile MCP inputs: oversized payloads, pathological nesting,
 * node-count blowups and prototype-polluting keys. Runs before Zod so the
 * schemas never see unbounded data, and never serializes an input whose size
 * is already known to be within budget.
 */
export function assertInputBudget(input: unknown): void {
  if (input === undefined || input === null) {
    return;
  }
  if (typeof input === "string") {
    if (byteLength(input) > MAX_MCP_INPUT_BYTES) {
      throw new Error("MCP input exceeds size budget");
    }
    return;
  }
  if (typeof input !== "object") {
    return;
  }
  const budget: Budget = { nodes: 0, size: 0 };
  walkBudget(input, 0, budget);
  if (budget.size > MAX_MCP_INPUT_BYTES) {
    throw new Error("MCP input exceeds size budget");
  }
  if (JSON.stringify(input) === undefined) {
    throw new Error("MCP input is not JSON serializable");
  }
}
