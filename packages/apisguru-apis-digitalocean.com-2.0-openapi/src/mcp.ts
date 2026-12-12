import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  assertBounded,
  redact,
  safeRecord,
  type CallArgs,
  type ClientOptions,
  type QueryValue,
} from "./client";
import { OPERATIONS, type OperationMeta, type OperationParam } from "./operations";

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
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown) => Promise<McpToolResult>;
}

/** Semantic MCP server exposing every operation of the DigitalOcean API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-digitalocean.com-2.0-openapi";
const SERVER_VERSION = "2.0.0";

/** Longest scalar accepted for a single MCP parameter (ReDoS/DoS guard). */
export const MAX_PARAM_LENGTH = 4096;

function paramSchema(param: OperationParam): z.ZodTypeAny {
  let field: z.ZodTypeAny;
  if (param.enumValues && param.enumValues.length > 0) {
    field = z.enum([...param.enumValues] as [string, ...string[]]);
  } else if (param.type === "integer") {
    field = z.number().int().finite();
  } else if (param.type === "number") {
    field = z.number().finite();
  } else if (param.type === "boolean") {
    field = z.boolean();
  } else if (param.type === "array") {
    field = z.array(z.union([z.string().max(MAX_PARAM_LENGTH), z.number()])).max(1000);
  } else {
    field = z.string().max(MAX_PARAM_LENGTH);
  }
  if (param.required) return field;
  return field.optional();
}

/** Strict Zod schema for one operation's inputs. */
export function operationSchema(operation: OperationMeta): z.ZodTypeAny {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const param of operation.params) {
    if (shape[param.name]) continue;
    shape[param.name] = paramSchema(param);
  }
  if (operation.hasBody) {
    shape["body"] = operation.bodyRequired ? z.unknown() : z.unknown().optional();
  }
  return z.object(shape).strict();
}

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data);
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  const message = redact(error instanceof Error ? error.message : "Unknown error", []);
  const status = error instanceof ApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
}

function toCallArgs(operation: OperationMeta, input: Record<string, unknown>): CallArgs {
  const pathValues: Record<string, string | number> = {};
  const query: Record<string, QueryValue> = {};
  const headers: Record<string, string> = {};
  for (const param of operation.params) {
    const value = input[param.name];
    if (value === undefined || value === null) continue;
    if (param.location === "path") pathValues[param.name] = value as string | number;
    else if (param.location === "query") query[param.name] = value as QueryValue;
    else headers[param.name] = String(value);
  }
  return { path: pathValues, query, headers, body: input["body"] };
}

/** Build the MCP tool for one operation, bound to an SDK client. */
export function createTool(client: OrchidClient, operation: OperationMeta): McpTool {
  const schema = operationSchema(operation);
  return {
    name: operation.operationId,
    description: `${operation.summary} (${operation.method} ${operation.path})`,
    method: operation.method,
    path: operation.path,
    operationId: operation.operationId,
    inputSchema: schema,
    handler: async (input: unknown): Promise<McpToolResult> => {
      try {
        assertBounded(input);
      } catch (error) {
        return errorResult(error);
      }
      const parsed = schema.safeParse(input);
      if (!parsed.success) {
        return { content: [{ type: "text", text: redact(parsed.error.message, []) }], isError: true };
      }
      try {
        const fields = safeRecord(parsed.data, "input") as Record<string, unknown>;
        const data = await client.call<unknown>(operation.method, operation.path, toCallArgs(operation, fields));
        return textResult(data);
      } catch (error) {
        return errorResult(error);
      }
    },
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return OPERATIONS.map((operation) => createTool(client, operation));
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: OrchidClient): McpServer {
  const tools = createMcpTools(client);
  const byName = new Map(tools.map((tool) => [tool.name, tool]));
  return {
    name: SERVER_NAME,
    version: SERVER_VERSION,
    tools,
    listTools: () => tools.map((tool) => ({ name: tool.name, description: tool.description, inputSchema: tool.inputSchema })),
    callTool: async (name: string, input: unknown): Promise<McpToolResult> => {
      const tool = byName.get(name);
      if (!tool) return { content: [{ type: "text", text: `Unknown tool: ${redact(name, [])}` }], isError: true };
      return tool.handler(input);
    },
  };
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new OrchidClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OrchidClient());

export type { ClientOptions };
