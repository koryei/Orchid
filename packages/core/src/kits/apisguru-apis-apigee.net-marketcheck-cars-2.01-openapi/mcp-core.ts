import type { z } from "zod";
import { ApiError, SDK_ENDPOINTS, type QueryParams } from "./client";
import { stripPoison } from "./strict-object";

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

/** Semantic MCP server exposing every operation of the Marketcheck Cars API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

/** MCP server identity. */
export const SERVER_NAME = "apisguru-apis-apigee.net-marketcheck-cars-2.01-openapi";
export const SERVER_VERSION = "0.0.1";

const OPERATIONS = new Map(SDK_ENDPOINTS.map((entry) => [entry.operationId, entry] as const));

/** Static metadata of one tool, resolved from the endpoint table. */
export interface ToolMeta {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Resolve a tool's method and path from its operation id. */
export function meta(operationId: string, name: string, description: string): ToolMeta {
  const operation = OPERATIONS.get(operationId);
  if (!operation) {
    throw new Error(`Unknown operationId: ${operationId}`);
  }
  return { name, description, method: operation.method, path: operation.path, operationId };
}

/** Remove secret-looking values from a message before it reaches a client. */
export function redact(message: string): string {
  return message
    .replace(/(api[_-]?key|token|authorization|bearer)(\s*[=:]\s*|\s+)[^\s,&;]+/gi, "$1=***")
    .replace(/[\r\n\u0000]+/g, " ");
}

/** Wrap a successful payload as MCP text content. */
export function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data);
  return { content: [{ type: "text", text }] };
}

/** Wrap a failure as a redacted MCP error result. */
export function errorResult(error: unknown): McpToolResult {
  const message = error instanceof Error ? redact(error.message) : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
}

/** Validate hostile input against a schema, run the handler, map the result. */
export async function run<Schema extends z.ZodTypeAny, Out>(
  schema: Schema,
  input: unknown,
  execute: (parsed: z.infer<Schema>) => Promise<Out>
): Promise<McpToolResult> {
  let parsed: z.infer<Schema>;
  try {
    parsed = schema.parse(stripPoison(input));
  } catch (error) {
    return errorResult(error);
  }
  try {
    return textResult(await execute(parsed));
  } catch (error) {
    return errorResult(error);
  }
}

/** Build one MCP tool from metadata, a Zod schema and an executor. */
export function tool<Schema extends z.ZodTypeAny>(
  metaInfo: ToolMeta,
  inputSchema: Schema,
  execute: (input: z.infer<Schema>) => Promise<unknown>
): McpTool {
  return {
    ...metaInfo,
    inputSchema,
    handler: (input: unknown) => run(inputSchema, input, execute),
  };
}

/** Narrow a validated tool input to the SDK query bag. */
export const query = (input: QueryParams): QueryParams => ({ ...input });
