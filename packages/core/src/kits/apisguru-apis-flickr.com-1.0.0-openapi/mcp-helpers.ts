/** MCP result helpers shared by the Flickr semantic MCP server. */

import { z } from "zod";
import { assertBoundedInput, redactSecrets } from "./guards";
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

/** A semantic MCP tool bound to exactly one OpenAPI operation. */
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

/** Wrap a value as a textual tool result. */
export function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data);
  return { content: [{ type: "text", text }] };
}

/** Render an error as a redacted, non-throwing tool result. */
export function errorResult(error: unknown): McpToolResult {
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  const text = status > 0 ? `${status}: ${message}` : message;
  return {
    content: [{ type: "text", text: redactSecrets(text) }],
    isError: true,
  };
}

/** Bounded-input guard, schema validation and error wrapping for one tool call. */
export async function execute<Schema extends z.ZodTypeAny, Out>(
  schema: Schema,
  input: unknown,
  run: (parsed: z.infer<Schema>) => Promise<Out>
): Promise<McpToolResult> {
  let parsed: z.infer<Schema>;
  try {
    assertBoundedInput(input);
    parsed = schema.parse(input);
  } catch (error) {
    return errorResult(error);
  }
  try {
    return textResult(await run(parsed));
  } catch (error) {
    return errorResult(error);
  }
}

/** Longest accepted string field of an MCP tool schema. */
export const MAX_FIELD_LENGTH = 4096;
