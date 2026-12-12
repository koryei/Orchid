/**
 * MCP plumbing shared by the SoundCloud MCP server: the structural schema
 * contract (so this module never depends on a schema library), the input
 * budget guard and the tool result helpers.
 */
import { redact } from "./transport";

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

/** One validation problem reported by a schema. */
export interface SchemaIssue {
  readonly path: readonly (string | number)[];
  readonly message: string;
}

/** Outcome of validating one tool input. */
export type ParseResult =
  | { readonly success: true; readonly data: unknown }
  | { readonly success: false; readonly error: { readonly issues: readonly SchemaIssue[] } };

/** The structural subset of a Zod schema the server actually relies on. */
export interface SchemaLike {
  safeParse(value: unknown): ParseResult;
}

/** A semantic MCP tool bound to one OpenAPI operation. */
export interface McpTool<Schema extends SchemaLike = SchemaLike> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: Schema;
  readonly handler: (input: unknown) => Promise<McpToolResult>;
}

/** Semantic MCP server exposing every operation of the SoundCloud API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: SchemaLike }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

/** Deepest accepted tool input (denial-of-service guard). */
export const MAX_INPUT_DEPTH = 16;

/** Largest accepted tool input, counted in values (denial-of-service guard). */
export const MAX_INPUT_NODES = 512;

/** Longest accepted string field (ReDoS / memory guard). */
export const MAX_INPUT_STRING = 8192;

/**
 * Reject oversized, deeply nested or prototype-polluting tool input BEFORE it
 * reaches a schema, so a hostile payload can never exhaust the parser.
 */
export function assertInputBudget(value: unknown): void {
  let nodes = 0;
  const walk = (entry: unknown, depth: number): void => {
    nodes += 1;
    if (nodes > MAX_INPUT_NODES) {
      throw new Error("Input rejected: too many values");
    }
    if (depth > MAX_INPUT_DEPTH) {
      throw new Error("Input rejected: nested too deeply");
    }
    if (typeof entry === "string") {
      if (entry.length > MAX_INPUT_STRING) {
        throw new Error("Input rejected: string too long");
      }
      return;
    }
    if (Array.isArray(entry)) {
      for (const item of entry) walk(item, depth + 1);
      return;
    }
    if (entry !== null && typeof entry === "object") {
      for (const [key, item] of Object.entries(entry)) {
        if (key === "__proto__" || key === "constructor" || key === "prototype") {
          throw new Error(`Input rejected: unsafe key ${key}`);
        }
        walk(item, depth + 1);
      }
    }
  };
  walk(value, 0);
}

/** Wrap a successful tool value as a redacted text content block. */
export function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : (JSON.stringify(data) ?? "null");
  return { content: [{ type: "text", text: redact(text) }] };
}

/** Wrap a failure as an error text content block, prefixed by its HTTP status. */
export function errorResult(error: unknown): McpToolResult {
  const message = error instanceof Error ? redact(error.message) : "Unknown error";
  const status = typeof (error as { status?: unknown } | null)?.status === "number" ? (error as { status: number }).status : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
}

/** Validate and execute one tool call, never throwing. */
export async function run(
  schema: SchemaLike,
  input: unknown,
  execute: (parsed: unknown) => Promise<unknown>
): Promise<McpToolResult> {
  try {
    assertInputBudget(input);
  } catch (error) {
    return errorResult(error);
  }
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return errorResult(
      new Error(parsed.error.issues.map((issue) => `${issue.path.join(".")}: ${issue.message}`).join("; "))
    );
  }
  try {
    return textResult(await execute(parsed.data));
  } catch (error) {
    return errorResult(error);
  }
}

/** `getRepository` becomes `get_repository`, the MCP tool naming convention. */
export function toolName(operationId: string): string {
  return operationId.replace(/([a-z0-9])([A-Z])/g, "$1_$2").toLowerCase();
}

/** `getRepository` becomes `Get repository`, used in tool descriptions. */
export function humanize(operationId: string): string {
  const spaced = operationId.replace(/([a-z0-9])([A-Z])/g, "$1 $2");
  return spaced.charAt(0).toUpperCase() + spaced.slice(1);
}
