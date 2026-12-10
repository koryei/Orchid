import { z } from "zod";
import {
  ApiError,
  OPERATIONS,
  OrchidClient,
  type CallInput,
  type ClientOptions,
  type OperationDef,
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

/** Semantic MCP server exposing every operation of the Admin API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-analyticsadmin-v1alpha-openapi";
const SERVER_VERSION = "0.0.1";

const QUERY_SCHEMAS: Readonly<Record<string, z.ZodTypeAny>> = {
  pageSize: z.number().int().min(0).optional().describe("Maximum number of resources to return."),
  showDeleted: z.boolean().optional().describe("Include soft-deleted resources."),
  prettyPrint: z.boolean().optional().describe("Return indented JSON."),
  names: z
    .array(z.string().min(1))
    .min(1)
    .optional()
    .describe("Resource names to retrieve in a batch request."),
  alt: z.enum(["json", "media", "proto"]).optional().describe("Data format for the response."),
  "$.xgafv": z.enum(["1", "2"]).optional().describe("V1 error format."),
};

function querySchema(name: string): z.ZodTypeAny {
  const known = QUERY_SCHEMAS[name];
  if (known) {
    return known;
  }
  return z.string().min(1).optional().describe(`Query parameter \`${name}\`.`);
}

function toolName(operationId: string): string {
  return operationId.replace(/^analyticsadmin\./, "").replace(/[^A-Za-z0-9]+/g, "_").toLowerCase();
}

function buildSchema(operation: OperationDef): z.ZodObject<z.ZodRawShape> {
  const shape: z.ZodRawShape = {};
  for (const param of operation.pathParams) {
    shape[param] = z
      .string()
      .min(1)
      .describe(`Path parameter \`${param}\` of ${operation.method} ${operation.path}.`);
  }
  for (const param of operation.query) {
    shape[param] = querySchema(param);
  }
  if (operation.hasBody) {
    shape.body = z.record(z.string(), z.unknown()).optional().describe("JSON request body.");
  }
  return z.object(shape).strict();
}

function textResult(data: unknown): McpToolResult {
  const text = data === undefined ? "{}" : typeof data === "string" ? data : JSON.stringify(data);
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

function toCallInput(operation: OperationDef, parsed: Record<string, unknown>): CallInput {
  const path: Record<string, string> = {};
  for (const param of operation.pathParams) {
    const value = parsed[param];
    if (typeof value === "string") {
      path[param] = value;
    }
  }
  const query: Record<string, string | number | boolean | readonly string[]> = {};
  for (const param of operation.query) {
    const value = parsed[param];
    if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
      query[param] = value;
    } else if (Array.isArray(value)) {
      query[param] = value.filter((item): item is string => typeof item === "string");
    }
  }
  return { path, query, body: parsed.body };
}

function buildTool(client: OrchidClient, operation: OperationDef): McpTool {
  const schema = buildSchema(operation);
  return {
    name: toolName(operation.operationId),
    description: `${operation.summary} (${operation.method} ${operation.path})`,
    method: operation.method,
    path: operation.path,
    operationId: operation.operationId,
    inputSchema: schema,
    handler: async (input: unknown): Promise<McpToolResult> => {
      const result = schema.safeParse(input);
      if (!result.success) {
        return errorResult(result.error);
      }
      try {
        const data = await client.call(operation.operationId, toCallInput(operation, result.data));
        return textResult(data);
      } catch (error) {
        return errorResult(error);
      }
    },
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return OPERATIONS.map((operation) => buildTool(client, operation));
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: OrchidClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new OrchidClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OrchidClient());

export type { ClientOptions };
