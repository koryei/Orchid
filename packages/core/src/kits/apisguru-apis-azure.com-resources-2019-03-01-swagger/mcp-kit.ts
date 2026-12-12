/**
 * MCP plumbing for the Azure Resource Management SDK.
 *
 * The runner turns any thrown error into a redacted, clamped text result, and
 * the limits keep a hostile input bounded before a handler ever runs. The Zod
 * field builders themselves live in ./schema.
 */
import { z } from "zod";

export { boundedString, jsonObjectSchema, pathParamSchema } from "./schema";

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

/** Semantic MCP server exposing every operation of an API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

/** A tool definition before its schema is turned into a guarded tool. */
export interface ToolDefinition<Schema extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: Schema;
  readonly execute: (input: z.output<Schema>) => Promise<unknown>;
}

/** Caps applied by the MCP surface. */
export interface McpLimits {
  readonly maxTextLength: number;
  readonly maxStringLength: number;
  readonly maxApiVersionLength: number;
  readonly maxObjectKeys: number;
  readonly maxArrayItems: number;
  readonly maxNestingDepth: number;
}

/** Canonical caps used by this package's MCP server. */
export const DEFAULT_LIMITS: McpLimits = {
  maxTextLength: 4000,
  maxStringLength: 4096,
  maxApiVersionLength: 32,
  maxObjectKeys: 128,
  maxArrayItems: 256,
  maxNestingDepth: 32,
};

/** Keys that can pollute object prototypes when merged. */
const DANGEROUS_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);
const CONTROL_CHARS_OR_BACKSLASH = /[\u0000-\u001f\u007f\\]/;

/** Percent-decode at most three times, returning null on malformed input. */
function decodeRounds(value: string): string | null {
  let current = value;
  for (let round = 0; round < 3; round += 1) {
    let next: string;
    try {
      next = decodeURIComponent(current);
    } catch {
      return null;
    }
    if (next === current) {
      return current;
    }
    current = next;
  }
  return current;
}

/** True when a path parameter cannot escape its path segment. */
export function isSafePathValue(value: string): boolean {
  if (CONTROL_CHARS_OR_BACKSLASH.test(value)) {
    return false;
  }
  const decoded = decodeRounds(value);
  if (decoded === null || CONTROL_CHARS_OR_BACKSLASH.test(decoded)) {
    return false;
  }
  return decoded.split("/").every((segment) => segment !== "." && segment !== "..");
}

/** True when a value carries no unsafe key, no exotic prototype and stays bounded. */
export function isBoundedJson(value: unknown, depth: number, limits: McpLimits): boolean {
  if (depth > limits.maxNestingDepth) {
    return false;
  }
  if (value === null || typeof value !== "object") {
    return true;
  }
  if (Array.isArray(value)) {
    if (value.length > limits.maxArrayItems) {
      return false;
    }
    return value.every((item) => isBoundedJson(item, depth + 1, limits));
  }
  const prototype: unknown = Object.getPrototypeOf(value);
  if (prototype !== null && prototype !== Object.prototype) {
    return false;
  }
  const record = value as Record<string, unknown>;
  const keys = Object.keys(record);
  if (keys.length > limits.maxObjectKeys) {
    return false;
  }
  return keys.every((key) => !DANGEROUS_KEYS.has(key) && isBoundedJson(record[key], depth + 1, limits));
}

/** Strip control characters and clamp a text block. */
export function sanitizeText(text: string, maxTextLength: number): string {
  const withoutControls = text.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, "");
  return withoutControls.length > maxTextLength
    ? `${withoutControls.slice(0, maxTextLength)}[truncated]`
    : withoutControls;
}

/** A text result, clamped to the text cap. */
export function textResult(data: unknown, maxTextLength: number): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data ?? null);
  return { content: [{ type: "text", text: sanitizeText(text, maxTextLength) }] };
}

/** An error result carrying the HTTP status when available, with tokens redacted. */
export function errorResult(
  error: unknown,
  statusOf: (error: unknown) => number,
  maxTextLength: number
): McpToolResult {
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = statusOf(error);
  const redacted = message.replace(/(Bearer\s+)\S+/gi, "$1[redacted]");
  const text = status > 0 ? `${status}: ${redacted}` : redacted;
  return {
    content: [{ type: "text", text: sanitizeText(text, maxTextLength) }],
    isError: true,
  };
}

/** Validate, execute and envelope one tool call. */
export async function runTool<Schema extends z.ZodTypeAny, Out>(
  schema: Schema,
  input: unknown,
  execute: (parsed: z.output<Schema>) => Promise<Out>,
  limits: McpLimits,
  statusOf: (error: unknown) => number
): Promise<McpToolResult> {
  if (!isBoundedJson(input, 0, limits)) {
    return errorResult(new Error("Rejected unsafe or oversized tool input"), statusOf, limits.maxTextLength);
  }
  let parsed: z.output<Schema>;
  try {
    parsed = schema.parse(input);
  } catch (error) {
    return errorResult(error, statusOf, limits.maxTextLength);
  }
  try {
    return textResult(await execute(parsed), limits.maxTextLength);
  } catch (error) {
    return errorResult(error, statusOf, limits.maxTextLength);
  }
}

/** Turn a tool definition into a guarded {@link McpTool}. */
export function tool<Schema extends z.ZodTypeAny>(
  def: ToolDefinition<Schema>,
  limits: McpLimits,
  statusOf: (error: unknown) => number
): McpTool {
  return {
    name: def.name,
    description: def.description,
    method: def.method,
    path: def.path,
    operationId: def.operationId,
    inputSchema: def.inputSchema,
    handler: (input: unknown) => runTool(def.inputSchema, input, def.execute, limits, statusOf),
  };
}

/** Status code of an error, or `0` when it carries none. */
export function statusOfError(error: unknown): number {
  if (error !== null && typeof error === "object" && "status" in error) {
    const status = (error as { status?: unknown }).status;
    return typeof status === "number" ? status : 0;
  }
  return 0;
}
