/**
 * Semantic MCP server for the Mailchimp Marketing API.
 *
 * Every OpenAPI operation is exposed as an MCP tool with a strict Zod input
 * schema and an executable handler wired to the SDK client.
 */
import { z } from "zod";
import { ApiError, OrchidClient, type QueryValue } from "./client";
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
  readonly structuredContent?: unknown;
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

/** Semantic MCP server exposing every operation of the Mailchimp Marketing API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-mailchimp.com-3.0.55-openapi";
const SERVER_VERSION = "3.0.55";

/** Convert an operation id into a snake_case MCP tool name. */
export function toolName(operationId: string): string {
  return operationId
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .replace(/([A-Z]+)([A-Z][a-z])/g, "$1_$2")
    .toLowerCase();
}

function paramSchema(param: OperationParam): z.ZodTypeAny {
  const base: z.ZodTypeAny =
    param.type === "integer" || param.type === "number"
      ? z.union([z.number(), z.string().regex(/^-?\d+(?:\.\d+)?$/, "Expected a numeric value")])
      : param.type === "boolean"
        ? z.union([z.boolean(), z.enum(["true", "false"])])
        : param.type === "array"
          ? z.union([z.array(z.string()), z.string()])
          : z.string();
  const described = base.describe(`${param.location} parameter "${param.name}" (${param.type})`);
  return param.required ? described : described.optional();
}

/** Build the strict Zod input schema of an operation. */
export function operationSchema(operation: OperationMeta): z.ZodObject<z.ZodRawShape> {
  const shape: z.ZodRawShape = {};
  for (const param of operation.params) {
    shape[param.name] = paramSchema(param);
  }
  if (operation.hasBody) {
    const body: z.ZodTypeAny = z.union([z.record(z.string(), z.unknown()), z.array(z.unknown())]);
    shape.body = (operation.bodyRequired ? body : body.optional()).describe(
      "JSON request body accepted by the operation"
    );
  }
  return z.object(shape).strict();
}

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data);
  return { content: [{ type: "text", text }], structuredContent: data };
}

function errorResult(error: unknown): McpToolResult {
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
}

function splitInput(
  operation: OperationMeta,
  input: Record<string, unknown>
): {
  pathParams: Record<string, string | number>;
  query: Record<string, QueryValue>;
  body: unknown;
} {
  const pathParams: Record<string, string | number> = {};
  const query: Record<string, QueryValue> = {};
  for (const param of operation.params) {
    const value = input[param.name];
    if (value === undefined || value === null) {
      continue;
    }
    const flattened = Array.isArray(value) ? value.join(",") : (value as QueryValue);
    if (param.location === "path") {
      pathParams[param.name] = flattened as string | number;
    } else {
      query[param.name] = flattened;
    }
  }
  return { pathParams, query, body: input.body };
}

/** Build one MCP tool per OpenAPI operation bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return OPERATIONS.map((operation) => {
    const schema = operationSchema(operation);
    return {
      name: toolName(operation.operationId),
      description: `${operation.summary || operation.operationId} [${operation.method} ${operation.path}]`,
      method: operation.method,
      path: operation.path,
      operationId: operation.operationId,
      inputSchema: schema,
      handler: async (input: unknown): Promise<McpToolResult> => {
        const parsed = schema.safeParse(input);
        if (!parsed.success) {
          return errorResult(new Error(parsed.error.issues.map((issue) => issue.message).join("; ")));
        }
        const { pathParams, query, body } = splitInput(
          operation,
          parsed.data as Record<string, unknown>
        );
        try {
          const result = await client.request(operation.method, operation.path, {
            pathParams,
            query,
            body,
          });
          return textResult(result);
        } catch (error) {
          return errorResult(error);
        }
      },
    };
  });
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: OrchidClient): McpServer {
  const tools = createMcpTools(client);
  const byName = new Map(tools.map((tool) => [tool.name, tool]));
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
      const tool = byName.get(name);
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
