import { z } from "zod";
import { ApiError, OrchidClient, type ClientOptions, type QueryValue } from "./client";
import { OPERATIONS } from "./operations";
import { PARAMETERS, type OperationParameters } from "./parameters";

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

/** Semantic MCP server exposing every operation of the API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-dfareporting-v4-openapi";
const SERVER_VERSION = "0.0.1";

function fieldSchema(type: string, required: boolean): z.ZodTypeAny {
  const base: z.ZodTypeAny =
    type === "boolean"
      ? z.boolean()
      : type === "integer" || type === "number"
        ? z.number()
        : type === "array"
          ? z.union([z.array(z.union([z.string(), z.number()])), z.string()])
          : z.string();
  return required ? base : base.optional();
}

function schemaFor(operationId: string, params: OperationParameters): z.ZodObject<z.ZodRawShape> {
  const shape: z.ZodRawShape = {};
  for (const name of params.path) {
    shape[name] = fieldSchema("string", true);
  }
  for (const [name, type, required] of params.query) {
    shape[name] = fieldSchema(type, required);
  }
  if (params.body) {
    shape["body"] = z.unknown().optional();
  }
  return z.object(shape).strict().describe(`${operationId} input parameters`);
}

function toolName(operationId: string): string {
  return operationId.replace(/[^A-Za-z0-9]+/g, "_").replace(/([a-z0-9])([A-Z])/g, "$1_$2").toLowerCase();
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

function buildTool(
  client: OrchidClient,
  method: string,
  path: string,
  operationId: string,
  params: OperationParameters
): McpTool {
  const inputSchema = schemaFor(operationId, params);
  return {
    name: toolName(operationId),
    description: `${method} ${path} (${operationId})`,
    method,
    path,
    operationId,
    inputSchema,
    handler: async (input: unknown): Promise<McpToolResult> => {
      const parsed = inputSchema.safeParse(input ?? {});
      if (!parsed.success) {
        return errorResult(parsed.error);
      }
      const values = parsed.data as Record<string, unknown>;
      const pathValues: Record<string, QueryValue> = {};
      for (const name of params.path) {
        pathValues[name] = values[name] as QueryValue;
      }
      const query: Record<string, QueryValue> = {};
      for (const [name] of params.query) {
        query[name] = values[name] as QueryValue;
      }
      try {
        return textResult(
          await client.call(operationId, { path: pathValues, query, body: values["body"] })
        );
      } catch (error) {
        return errorResult(error);
      }
    },
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return OPERATIONS.map(([method, path, operationId]) =>
    buildTool(client, method, path, operationId, PARAMETERS[operationId] ?? { path: [], query: [], body: false })
  );
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: OrchidClient): McpServer {
  const tools = createMcpTools(client);
  return {
    name: SERVER_NAME,
    version: SERVER_VERSION,
    tools,
    listTools: () =>
      tools.map((tool) => ({ name: tool.name, description: tool.description, inputSchema: tool.inputSchema })),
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new OrchidClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OrchidClient());

export type { ClientOptions };
