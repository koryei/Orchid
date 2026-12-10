/**
 * Semantic MCP server for PayRun.IO.
 *
 * Every OpenAPI operation is exposed as an MCP tool with a strict Zod input
 * schema and an executable handler wired to the SDK client.
 */
import { z } from "zod";
import {
  OPERATION_DESCRIPTORS,
  PayRunClient,
  PayRunError,
  type CallOptions,
  type JsonObject,
  type OperationDescriptor,
  type QueryValue,
} from "./client";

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

/** Semantic MCP server over a PayRun.IO client. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-payrun.io-23.24.2.136-openapi";
const SERVER_VERSION = "23.24.2.136";

const queryValueSchema = z.union([z.string(), z.number(), z.boolean()]);
const bodySchema = z.union([z.record(z.unknown()), z.array(z.unknown()), z.string()]);

/** Convert an operation id such as `GetEmployer` to `get_employer`. */
export function toToolName(operationId: string): string {
  return operationId
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .replace(/([A-Z]+)([A-Z][a-z])/g, "$1_$2")
    .replace(/[^A-Za-z0-9]+/g, "_")
    .toLowerCase();
}

/** Build the strict Zod input schema for one operation. */
export function buildInputSchema(op: OperationDescriptor): z.ZodObject<z.ZodRawShape> {
  const shape: z.ZodRawShape = {};
  for (const name of op.pathParams) {
    shape[name] = z.string().min(1).describe(`Path parameter {${name}} of ${op.method} ${op.path}`);
  }
  for (const name of op.queryParams) {
    shape[name] = queryValueSchema.optional().describe(`Query parameter ${name}`);
  }
  if (op.hasBody) {
    shape.body = bodySchema.optional().describe("JSON request body");
  }
  return z.object(shape).strict();
}

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data ?? null);
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof PayRunError ? error.status : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
}

function describe(op: OperationDescriptor): string {
  const parts = [`${op.operationId}: ${op.method} ${op.path}.`];
  if (op.pathParams.length > 0) parts.push(`Path parameters: ${op.pathParams.join(", ")}.`);
  if (op.queryParams.length > 0) parts.push(`Query parameters: ${op.queryParams.join(", ")}.`);
  if (op.hasBody) parts.push("Accepts a JSON request body.");
  return parts.join(" ");
}

/** Build one MCP tool for an operation, bound to a client. */
export function createMcpTool(op: OperationDescriptor, client: PayRunClient): McpTool {
  const inputSchema = buildInputSchema(op);
  return {
    name: toToolName(op.operationId),
    description: describe(op),
    method: op.method,
    path: op.path,
    operationId: op.operationId,
    inputSchema,
    handler: async (input: unknown): Promise<McpToolResult> => {
      const parsed = inputSchema.safeParse(input ?? {});
      if (!parsed.success) {
        return errorResult(new Error(`Invalid input for ${op.operationId}: ${parsed.error.issues
          .map((issue) => `${issue.path.join(".") || "input"} ${issue.message}`)
          .join("; ")}`));
      }
      const values = parsed.data as Record<string, unknown>;
      const pathParams: Record<string, string> = {};
      for (const name of op.pathParams) {
        pathParams[name] = String(values[name]);
      }
      const query: Record<string, QueryValue> = {};
      for (const name of op.queryParams) {
        const value = values[name];
        if (value !== undefined) query[name] = value as QueryValue;
      }
      try {
        const data = await client.request(op.operationId, {
          pathParams,
          query,
          body: values.body,
        });
        return textResult(data);
      } catch (error) {
        return errorResult(error);
      }
    },
  };
}

/** Build the full MCP tool catalogue for a client (100% of operations). */
export function createMcpTools(client: PayRunClient): readonly McpTool[] {
  return OPERATION_DESCRIPTORS.map((op) => createMcpTool(op, client));
}

/** Build a semantic MCP server over a client. */
export function createMcpServer(client: PayRunClient): McpServer {
  const tools = createMcpTools(client);
  const byName = new Map(tools.map((tool) => [tool.name, tool]));
  return {
    name: SERVER_NAME,
    version: SERVER_VERSION,
    tools,
    listTools: () =>
      tools.map((tool) => ({ name: tool.name, description: tool.description, inputSchema: tool.inputSchema })),
    callTool: async (name, input) => {
      const tool = byName.get(name);
      if (!tool) {
        return { content: [{ type: "text", text: `Unknown tool: ${name}` }], isError: true };
      }
      return tool.handler(input);
    },
  };
}

/** Tool catalogue of the default MCP server instance. */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new PayRunClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new PayRunClient());

export type { CallOptions, JsonObject };
