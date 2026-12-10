import { z } from "zod";
import {
  ApiError,
  ContentClient,
  SDK_ENDPOINTS,
  type CallOptions,
  type ClientOptions,
  type JsonValue,
  type OperationId,
  type PathValue,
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

/** Semantic MCP server exposing every operation of the Content API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-content-v2.1-openapi";
const SERVER_VERSION = "2.1";

const queryValueSchema = z.union([z.string(), z.number(), z.boolean(), z.null()]);

const querySchema = z
  .record(queryValueSchema)
  .describe("Query-string parameters accepted by the operation");

const bodySchema = z
  .unknown()
  .describe("JSON request body sent as application/json when provided");

const PATH_PARAM_PATTERN = /\{([^}]+)\}/g;

function pathParamNames(path: string): string[] {
  const names: string[] = [];
  for (const match of path.matchAll(PATH_PARAM_PATTERN)) {
    const name = match[1];
    if (name !== undefined) {
      names.push(name);
    }
  }
  return names;
}

function toolName(operationId: string): string {
  return operationId
    .replace(/^content\./, "")
    .replace(/[.:]/g, "_")
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .toLowerCase();
}

function buildInputSchema(path: string): z.ZodObject<z.ZodRawShape, "strict"> {
  const shape: z.ZodRawShape = {};
  for (const name of pathParamNames(path)) {
    shape[name] = z
      .string()
      .min(1)
      .describe(`Required path parameter \`${name}\` (URL-encoded, no traversal sequences)`);
  }
  shape.query = querySchema.optional();
  shape.body = bodySchema.optional();
  return z.object(shape).strict();
}

function textResult(data: JsonValue | undefined): McpToolResult {
  const text = data === undefined ? "null" : JSON.stringify(data);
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

function toCallOptions(parsed: Record<string, unknown>, path: string): CallOptions {
  const pathParams: Record<string, PathValue> = {};
  for (const name of pathParamNames(path)) {
    const value = parsed[name];
    if (typeof value === "string" || typeof value === "number") {
      pathParams[name] = value;
    }
  }
  const options: CallOptions = { pathParams };
  const query = parsed.query;
  if (query !== undefined) {
    options.query = query as Record<string, QueryValue>;
  }
  const body = parsed.body;
  if (body !== undefined) {
    options.body = body as JsonValue;
  }
  return options;
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: ContentClient): readonly McpTool[] {
  return SDK_ENDPOINTS.map((endpoint) => {
    const schema = buildInputSchema(endpoint.path);
    const operationId = endpoint.operationId as OperationId;
    return {
      name: toolName(endpoint.operationId),
      description: `${endpoint.method} ${endpoint.path} (${endpoint.operationId}) of the Google Content API for Shopping.`,
      method: endpoint.method,
      path: endpoint.path,
      operationId: endpoint.operationId,
      inputSchema: schema,
      handler: async (input: unknown): Promise<McpToolResult> => {
        const parsed = schema.safeParse(input);
        if (!parsed.success) {
          return errorResult(parsed.error);
        }
        try {
          const data = await client.call(
            operationId,
            toCallOptions(parsed.data as Record<string, unknown>, endpoint.path)
          );
          return textResult(data);
        } catch (error) {
          return errorResult(error);
        }
      },
    };
  });
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: ContentClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new ContentClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new ContentClient());

export type { CallOptions, ClientOptions, JsonValue };
