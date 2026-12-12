import { z } from "zod";
import { ApiError, assertSafeJson } from "./client";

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

/** Semantic MCP server exposing every operation of the Run History API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

/** Matches a bearer credential inside an error message. */
const BEARER_TOKEN = /Bearer\s+[^\s"',;]+/gi;

/** Strip bearer credentials from any text before it leaves the server. */
export function sanitizeText(text: string): string {
  return text.replace(BEARER_TOKEN, "Bearer [REDACTED]");
}

export function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data ?? null);
  return { content: [{ type: "text", text: sanitizeText(text) }] };
}

export function errorResult(error: unknown): McpToolResult {
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  const text = status > 0 ? `${status}: ${message}` : message;
  return {
    content: [{ type: "text", text: sanitizeText(text) }],
    isError: true,
  };
}

/**
 * Validate raw tool input before it reaches a handler.
 *
 * A hostile input is answered with a fixed message so neither the rejected
 * payload nor any credential inside it can be reflected back to the caller.
 */
export async function run<Schema extends z.ZodTypeAny, Out>(
  schema: Schema,
  input: unknown,
  execute: (parsed: z.infer<Schema>) => Promise<Out>
): Promise<McpToolResult> {
  let parsed: z.infer<Schema>;
  try {
    assertSafeJson(input);
    parsed = schema.parse(input);
  } catch {
    return {
      content: [{ type: "text", text: "Invalid tool input" }],
      isError: true,
    };
  }
  try {
    return textResult(await execute(parsed));
  } catch (error) {
    return errorResult(error);
  }
}

/** Tool definition helper: keeps the schema and handler on the same instance. */
export function tool<Schema extends z.ZodTypeAny>(
  name: string,
  description: string,
  method: string,
  path: string,
  operationId: string,
  inputSchema: Schema,
  execute: (parsed: z.infer<Schema>) => Promise<unknown>
): McpTool<Schema> {
  return {
    name,
    description,
    method,
    path,
    operationId,
    inputSchema,
    handler: (input: unknown) => run(inputSchema, input, execute),
  };
}
