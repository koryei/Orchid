import { z } from "zod";
import {
  AlerterSystemClient,
  ApiError,
  type ClientOptions,
  type QueryValue,
  type RequestInput,
} from "./client";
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

/** Semantic MCP server exposing every operation of the Alerter System API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-alertersystem.com-1.7.0-openapi";
const SERVER_VERSION = "1.7.0";

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data);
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

function toolName(operationId: string): string {
  const slug = operationId
    .replace(/[^A-Za-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .toLowerCase();
  return slug.length > 0 ? slug : "operation";
}

function queryValueSchema(name: string): z.ZodTypeAny {
  const base = name.endsWith("[]") ? z.array(z.string()) : z.string();
  return base.optional().describe(`Query parameter \`${name}\``);
}

function buildSchema(operation: Operation): z.ZodObject<z.ZodRawShape> {
  const shape: z.ZodRawShape = {};

  if (operation.pathParams.length > 0) {
    const pathShape: z.ZodRawShape = {};
    for (const name of operation.pathParams) {
      pathShape[name] = z.string().min(1).describe(`Path parameter \`${name}\``);
    }
    shape.path = z.object(pathShape).strict().describe("Path parameters of the operation");
  }

  if (operation.queryParams.length > 0) {
    const queryShape: z.ZodRawShape = {};
    for (const name of operation.queryParams) {
      queryShape[name] = queryValueSchema(name);
    }
    shape.query = z.object(queryShape).strict().optional().describe("Query string parameters");
  }

  if (operation.bodyContentType !== null) {
    shape.body = operation.bodyContentType.startsWith("multipart/form-data")
      ? z
          .union([z.record(z.unknown()), z.instanceof(FormData)])
          .describe("Multipart form fields as an object, or a ready FormData instance")
      : z.record(z.unknown()).describe("JSON request body object");
  }

  return z.object(shape).strict();
}

function collectQuery(parsed: Record<string, unknown>): Record<string, QueryValue> {
  const query: Record<string, QueryValue> = {};
  for (const [key, value] of Object.entries(parsed)) {
    if (value === undefined) continue;
    if (Array.isArray(value)) {
      query[key] = value.map((item) => String(item));
    } else if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
      query[key] = value;
    }
  }
  return query;
}

/** Build the MCP tool for one operation, bound to a specific SDK client. */
export function createTool(client: AlerterSystemClient, operation: Operation, name: string): McpTool {
  const schema = buildSchema(operation);
  return {
    name,
    description: `${operation.summary} (${operation.method} ${operation.path})`,
    method: operation.method,
    path: operation.path,
    operationId: operation.operationId,
    inputSchema: schema,
    handler: async (input: unknown): Promise<McpToolResult> => {
      const parsed = schema.safeParse(input);
      if (!parsed.success) {
        return errorResult(new Error(parsed.error.issues.map((issue) => issue.message).join("; ")));
      }
      const values = parsed.data as Record<string, unknown>;
      const requestInput: RequestInput = {};
      if (values.path !== undefined) {
        requestInput.path = values.path as Record<string, string | number>;
      }
      if (values.query !== undefined) {
        requestInput.query = collectQuery(values.query as Record<string, unknown>);
      }
      if (values.body !== undefined) {
        requestInput.body = values.body;
      }
      try {
        return textResult(await client.request(operation, requestInput));
      } catch (error) {
        return errorResult(error);
      }
    },
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: AlerterSystemClient): readonly McpTool[] {
  const used = new Set<string>();
  return OPERATIONS.map((operation) => {
    const base = toolName(operation.operationId);
    let name = base;
    let suffix = 2;
    while (used.has(name)) {
      name = `${base}_${suffix}`;
      suffix += 1;
    }
    used.add(name);
    return createTool(client, operation, name);
  });
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: AlerterSystemClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new AlerterSystemClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new AlerterSystemClient());

export type { ClientOptions };
