import { z } from "zod";
import { ApiError, BatchClient, type RequestOptions } from "./client";
import { OPERATIONS, type Operation } from "./operations";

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

/** Parsed input accepted by every generated MCP tool. */
export interface ToolInput {
  readonly pathParams?: Record<string, string | number | boolean>;
  readonly query?: Record<string, string | number | boolean | null>;
  readonly headers?: Record<string, string | number | boolean | null>;
  readonly body?: unknown;
}

/** Schema type used by MCP tool input validation. */
export type ToolInputSchema = z.ZodType<ToolInput, z.ZodTypeDef, unknown>;

/** A semantic MCP tool bound to one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: ToolInputSchema;
  readonly handler: (input: unknown) => Promise<McpToolResult>;
}

/** Semantic MCP server exposing every operation of the Azure Batch API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: ToolInputSchema }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-windows.net-batch-batchservice-2018-08-01.7.0-swagger";
const SERVER_VERSION = "0.0.1";

const scalar = z.union([z.string(), z.number(), z.boolean(), z.null()]);
const pathValue = z.union([z.string().min(1), z.number(), z.boolean()]);

function buildSchema(op: Operation): ToolInputSchema {
  const pathShape: Record<string, typeof pathValue> = {};
  for (const name of op.pathParams) {
    pathShape[name] = pathValue;
  }
  const pathSchema =
    op.pathParams.length > 0
      ? z.object(pathShape).strict()
      : z.object({}).strict().optional();

  return z
    .object({
      pathParams: pathSchema,
      query: z.record(scalar).optional(),
      headers: z.record(scalar).optional(),
      body: z.unknown().optional(),
    })
    .strict();
}

function toolName(op: Operation): string {
  return op.operationId
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .replace(/([A-Z]+)([A-Z][a-z])/g, "$1_$2")
    .toLowerCase();
}

function textResult(data: unknown): McpToolResult {
  if (data === undefined) {
    return { content: [{ type: "text", text: "null" }] };
  }
  const text = typeof data === "string" ? data : JSON.stringify(data);
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  const text = status > 0 ? `${status}: ${message}` : message;
  return { content: [{ type: "text", text }], isError: true };
}

function createTool(client: BatchClient, op: Operation, schema: ToolInputSchema): McpTool {
  const parts = [op.summary, `(${op.method} ${op.path})`];
  if (op.pathParams.length > 0) {
    parts.push(`Path parameters: ${op.pathParams.join(", ")}.`);
  }
  if (op.hasBody) {
    parts.push("Accepts a JSON request body.");
  }
  return {
    name: toolName(op),
    description: parts.join(" "),
    method: op.method,
    path: op.path,
    operationId: op.operationId,
    inputSchema: schema,
    handler: async (input: unknown): Promise<McpToolResult> => {
      const parsed = schema.safeParse(input);
      if (!parsed.success) {
        return errorResult(new Error(parsed.error.issues.map((issue) => issue.message).join("; ")));
      }
      const value = parsed.data;
      const requestOptions: RequestOptions = {
        pathParams: value.pathParams,
        query: value.query,
        headers: value.headers,
        body: value.body,
      };
      try {
        const response = await client.call(op.method, op.path, requestOptions);
        return textResult(response.body);
      } catch (error) {
        return errorResult(error);
      }
    },
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: BatchClient): readonly McpTool[] {
  return OPERATIONS.map((op) => createTool(client, op, buildSchema(op)));
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: BatchClient): McpServer {
  const tools = createMcpTools(client);
  return {
    name: SERVER_NAME,
    version: SERVER_VERSION,
    tools,
    listTools: () =>
      tools.map((tool) => ({
        name: tool.name,
        description: tool.description,
        inputSchema: tool.inputSchema,
      })),
    callTool: async (name, input) => {
      const tool = tools.find((entry) => entry.name === name);
      if (!tool) {
        return { content: [{ type: "text", text: `Unknown tool: ${name}` }], isError: true };
      }
      return tool.handler(input);
    },
  };
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new BatchClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new BatchClient());

export { BatchClient };
