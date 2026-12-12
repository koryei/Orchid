/**
 * Shared MCP vocabulary: the tool and server contracts, the bounded input
 * inspector and the result envelopes returned by every handler.
 */
import type { z } from "zod";
import { ApiError } from "./transport";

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

/** Semantic MCP server exposing every operation of the API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

/** Deepest accepted MCP tool input nesting. */
const MAX_INPUT_DEPTH = 32;
/** Largest accepted MCP tool input node count. */
const MAX_INPUT_NODES = 20_000;
/** Keys that would let attacker-controlled input reach an object prototype. */
const FORBIDDEN_INPUT_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);

interface InputBudget {
  nodes: number;
}

/**
 * Reject oversized or deeply nested MCP payloads and any prototype-polluting
 * key before the Zod schema runs, so a hostile client cannot turn schema
 * validation into a denial-of-service amplifier.
 */
export function inspectInput(value: unknown, depth: number, budget: InputBudget): void {
  if (depth > MAX_INPUT_DEPTH) {
    throw new Error("Input nesting too deep");
  }
  budget.nodes += 1;
  if (budget.nodes > MAX_INPUT_NODES) {
    throw new Error("Input too large");
  }
  if (value === null || typeof value !== "object") {
    return;
  }
  if (Array.isArray(value)) {
    for (const entry of value) {
      inspectInput(entry, depth + 1, budget);
    }
    return;
  }
  for (const [key, entry] of Object.entries(value as Record<string, unknown>)) {
    if (FORBIDDEN_INPUT_KEYS.has(key)) {
      throw new Error(`Prototype pollution key rejected: ${key}`);
    }
    inspectInput(entry, depth + 1, budget);
  }
}

/** Wrap a successful API payload as a text content block. */
export function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : data === undefined ? "null" : JSON.stringify(data);
  return { content: [{ type: "text", text }] };
}

/** Wrap a failure as an error content block, prefixing the HTTP status when known. */
export function errorResult(error: unknown): McpToolResult {
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
}
