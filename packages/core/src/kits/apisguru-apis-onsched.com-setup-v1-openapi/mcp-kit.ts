/**
 * Zod input schemas, result envelopes and the MCP tool/server assembly for
 * table-driven SDKs. A package only supplies its endpoint rows and its client;
 * every tool name, schema and handler is derived here.
 */

import { z } from "zod";
import { ApiError, type OperationCaller } from "./client-kit";
import { humanize, pathParams, toolName } from "./endpoints-kit";
import { FORBIDDEN_KEYS, redactSecrets } from "./security";
import type { OperationParams } from "./types";

/** Bounded scalar: caps length so oversized payloads are refused cheaply. */
const paramValue = z
  .union([z.string().min(1).max(1_024), z.number().finite(), z.boolean()])
  .describe("Bounded scalar parameter value");

/** Query keys are bounded and never prototype keys. */
const queryKey = z
  .string()
  .min(1)
  .max(128)
  .refine((key) => !FORBIDDEN_KEYS.has(key), "Forbidden query parameter name");

const queryValue = z.union([z.string().max(4_096), z.number().finite(), z.boolean(), z.null()]);

/** Body is size-capped before it is ever serialised. */
const bodyValue = z
  .unknown()
  .refine(
    (value) => value === undefined || JSON.stringify(value ?? null).length <= 262_144,
    "Body too large"
  );

/** Strict input schema of one operation, with one field per path placeholder. */
export function buildInputSchema(placeholderNames: readonly string[]): z.ZodObject<z.ZodRawShape> {
  const pathShape: Record<string, z.ZodTypeAny> = {};
  for (const rawName of placeholderNames) {
    pathShape[rawName] = paramValue.describe(`Path parameter "${rawName}"`);
  }
  const shape: Record<string, z.ZodTypeAny> = {};
  if (placeholderNames.length > 0) {
    shape.path = z.object(pathShape).strict().describe("Values substituted into the URL path");
  }
  shape.query = z
    .record(queryKey, queryValue)
    .optional()
    .describe("Query-string parameters; undefined, null and empty values are dropped");
  shape.body = bodyValue.optional().describe("JSON request body");
  return z.object(shape).strict();
}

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

/** One OpenAPI operation a tool catalogue is built from. */
export interface ToolOperation {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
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

/** Successful tool result carrying the payload as text. */
export function textResult(data: unknown): McpToolResult {
  if (data === undefined || data === null) {
    return { content: [{ type: "text", text: "" }] };
  }
  const text = typeof data === "string" ? data : JSON.stringify(data);
  return { content: [{ type: "text", text }] };
}

/** Errors are flattened to one line and stripped of any bearer secret. */
export function errorResult(error: unknown, secret?: string): McpToolResult {
  const raw = error instanceof Error ? error.message : "Unknown error";
  const message = redactSecrets(raw.replace(/[\r\n]+/g, " "), [secret]);
  const status = error instanceof ApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
}

interface ToolInput {
  path?: Record<string, string | number | boolean>;
  query?: Record<string, string | number | boolean | null>;
  body?: unknown;
}

async function run<Schema extends z.ZodTypeAny, Out>(
  schema: Schema,
  input: unknown,
  execute: (parsed: z.infer<Schema>) => Promise<Out>
): Promise<McpToolResult> {
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return errorResult(parsed.error);
  }
  try {
    return textResult(await execute(parsed.data as z.infer<Schema>));
  } catch (error) {
    return errorResult(error);
  }
}

/** Build one MCP tool bound to an SDK operation. */
export function assembleTool(client: OperationCaller, endpoint: ToolOperation): McpTool {
  const inputSchema = buildInputSchema(pathParams(endpoint.path));
  return {
    name: toolName(endpoint.operationId),
    description: `${humanize(endpoint.operationId)} from ${endpoint.method} ${endpoint.path}.`,
    method: endpoint.method,
    path: endpoint.path,
    operationId: endpoint.operationId,
    inputSchema,
    handler: (input) =>
      run(inputSchema, input, async (parsed): Promise<unknown> => {
        const toolInput = parsed as ToolInput;
        const params: OperationParams = {
          path: toolInput.path,
          query: toolInput.query,
          body: toolInput.body,
        };
        return client.call<unknown>(endpoint.method, endpoint.path, params);
      }),
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function assembleTools(
  client: OperationCaller,
  endpoints: readonly ToolOperation[]
): readonly McpTool[] {
  return endpoints.map((endpoint) => assembleTool(client, endpoint));
}

/** Build a semantic MCP server over an SDK client. */
export function assembleServer(
  name: string,
  version: string,
  tools: readonly McpTool[]
): McpServer {
  return {
    name,
    version,
    tools,
    listTools: () =>
      tools.map((tool) => ({
        name: tool.name,
        description: tool.description,
        inputSchema: tool.inputSchema,
      })),
    callTool: async (toolNameValue, input) => {
      const tool = tools.find((entry) => entry.name === toolNameValue);
      if (!tool) {
        return { content: [{ type: "text", text: "Unknown tool" }], isError: true };
      }
      return tool.handler(input);
    },
  };
}
