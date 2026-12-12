/**
 * Semantic MCP tool surface for The Racing API: hostile-input guards, strict
 * Zod validation, SDK dispatch and the JSON text envelopes tools return.
 */
import { z } from "zod";
import { ApiError } from "./engine";
import { assertBoundedPayload, isForbiddenKey, MAX_INPUT_DEPTH, MAX_INPUT_NODES } from "./security";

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

/** Listed tool descriptor. */
export interface McpToolDescriptor {
  readonly name: string;
  readonly description: string;
  readonly inputSchema: z.ZodTypeAny;
}

/** Semantic MCP server exposing every operation of an API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly McpToolDescriptor[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

/** Successful tool result carrying the JSON payload as text. */
export function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data);
  return { content: [{ type: "text", text }] };
}

/** Failed tool result; the HTTP status prefixes the message when known. */
export function errorResult(error: unknown): McpToolResult {
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
}

/** Reject prototype-polluting keys anywhere in the input graph. */
export function assertNoForbiddenKeys(value: unknown): void {
  const stack: unknown[] = [value];
  while (stack.length > 0) {
    const current = stack.pop();
    if (Array.isArray(current)) {
      for (const item of current) {
        stack.push(item);
      }
    } else if (current !== null && typeof current === "object") {
      for (const key of Object.keys(current as Record<string, unknown>)) {
        if (isForbiddenKey(key)) {
          throw new Error(`Forbidden key in input: ${key}`);
        }
        stack.push((current as Record<string, unknown>)[key]);
      }
    }
  }
}

/** Guard hostile payloads before Zod validation (bounded depth/size). */
export function guardInput(input: unknown): void {
  assertBoundedPayload(input);
  assertNoForbiddenKeys(input);
}

/** Validate then execute one tool body, mapping every failure to a tool result. */
export async function runTool<Schema extends z.ZodTypeAny, Out>(
  schema: Schema,
  input: unknown,
  execute: (parsed: z.output<Schema>) => Promise<Out>
): Promise<McpToolResult> {
  let parsed: z.output<Schema>;
  try {
    guardInput(input);
    parsed = schema.parse(input);
  } catch (error) {
    return errorResult(error);
  }
  try {
    return textResult(await execute(parsed));
  } catch (error) {
    return errorResult(error);
  }
}

/** Hard limits enforced on every MCP tool input payload. */
export const MCP_INPUT_LIMITS = { maxDepth: MAX_INPUT_DEPTH, maxNodes: MAX_INPUT_NODES } as const;
