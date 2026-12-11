import { z } from "zod";
import { ApiError, LogicClient, type ClientOptions, type QueryParams } from "./client";
import { ENDPOINT_TABLE, pathParamNames } from "./endpoints";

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

/** Semantic MCP server exposing every operation of the Logic Apps API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-logic-2018-07-01-preview-swagger";
const SERVER_VERSION = "0.0.1";
const BODY_METHODS = new Set<string>(["POST", "PUT", "PATCH"]);

/** Convert an OpenAPI `operationId` into a snake_case MCP tool name. */
export function toolName(operationId: string): string {
  return operationId
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .replace(/[^A-Za-z0-9]+/g, "_")
    .toLowerCase();
}

const querySchema = z.record(z.string(), z.union([z.string(), z.number(), z.boolean()]));

/**
 * Generate the strict Zod input schema of one operation from its path
 * template: one required string per `{placeholder}` plus optional query/body.
 */
export function schemaFor(method: string, path: string): z.ZodType<Record<string, unknown>> {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const name of pathParamNames(path)) {
    shape[name] = z.string().min(1).describe(`Path parameter {${name}}`);
  }
  shape.query = querySchema.optional().describe("Optional query-string parameters");
  if (BODY_METHODS.has(method)) {
    shape.body = z.unknown().optional().describe("Optional JSON request body");
  }
  return z.object(shape).strict();
}

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data ?? null);
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
}

function buildTool(client: LogicClient, method: string, path: string, operationId: string): McpTool {
  const inputSchema = schemaFor(method, path);
  const paramNames = pathParamNames(path);
  const paramList = paramNames.length > 0 ? ` with path parameters ${paramNames.join(", ")}` : "";
  return {
    name: toolName(operationId),
    description: `Calls ${method} ${path} (${operationId})${paramList}.`,
    method,
    path,
    operationId,
    inputSchema,
    handler: async (input: unknown): Promise<McpToolResult> => {
      const parsed = inputSchema.safeParse(input ?? {});
      if (!parsed.success) {
        return errorResult(parsed.error);
      }
      const values = parsed.data;
      const pathParams: Record<string, string> = {};
      for (const name of paramNames) {
        pathParams[name] = String(values[name]);
      }
      const query = (values.query ?? {}) as QueryParams;
      const requestOptions = { pathParams, query, body: values.body };
      try {
        return textResult(await client.call(operationId, requestOptions));
      } catch (error) {
        return errorResult(error);
      }
    },
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: LogicClient): readonly McpTool[] {
  return ENDPOINT_TABLE.map((row) => buildTool(client, row[0], row[1], row[2]));
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: LogicClient): McpServer {
  const tools = createMcpTools(client);
  return {
    name: SERVER_NAME,
    version: SERVER_VERSION,
    tools,
    listTools: () => tools.map((tool) => ({ name: tool.name, description: tool.description, inputSchema: tool.inputSchema })),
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new LogicClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new LogicClient());

export type { ClientOptions };
