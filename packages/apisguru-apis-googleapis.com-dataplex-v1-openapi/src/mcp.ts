import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  SDK_OPERATIONS,
  findOperation,
  type CallArgs,
  type ClientOptions,
  type JsonValue,
  type OperationSpec,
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

/** Semantic MCP server exposing every operation of the Cloud Dataplex API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-dataplex-v1-openapi";
const SERVER_VERSION = "0.0.1";

function toolName(operationId: string): string {
  return operationId.replace(/[^A-Za-z0-9]+/g, "_").replace(/^_+|_+$/g, "");
}

function paramSchema(type: string): z.ZodTypeAny {
  if (type === "i") {
    return z.number().int().describe("Integer value");
  }
  if (type === "b") {
    return z.boolean().describe("Boolean value");
  }
  return z.string().min(1).describe("String value");
}

function paramName(entry: string): string {
  const idx = entry.lastIndexOf(":");
  return idx < 0 ? entry : entry.slice(0, idx);
}

function paramType(entry: string): string {
  const idx = entry.lastIndexOf(":");
  return idx < 0 ? "s" : entry.slice(idx + 1);
}

/** Build the strict Zod input schema for one operation. */
export function buildInputSchema(operation: OperationSpec): z.ZodObject<z.ZodRawShape> {
  const pathShape: z.ZodRawShape = {};
  for (const param of operation.pathParams) {
    pathShape[param] = z.string().min(1).describe(`Path parameter \`${param}\``);
  }
  const queryShape: z.ZodRawShape = {};
  for (const param of operation.queryParams) {
    queryShape[paramName(param)] = paramSchema(paramType(param)).optional();
  }
  const shape: z.ZodRawShape = {
    path: z.object(pathShape).strict().describe("Path template parameters"),
    query: z.object(queryShape).strict().optional().describe("Query string parameters"),
  };
  if (operation.hasBody) {
    shape.body = z.unknown().optional().describe("JSON request body");
  }
  return z.object(shape).strict();
}

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data);
  return { content: [{ type: "text", text: text ?? "null" }] };
}

function errorResult(error: unknown): McpToolResult {
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  const issues = error instanceof z.ZodError ? error.issues.map((issue) => issue.message).join("; ") : "";
  const detail = issues.length > 0 ? issues : message;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : detail }],
    isError: true,
  };
}

async function run<Schema extends z.ZodTypeAny, Out>(
  schema: Schema,
  input: unknown,
  execute: (parsed: z.infer<Schema>) => Promise<Out>
): Promise<McpToolResult> {
  let parsed: z.infer<Schema>;
  try {
    parsed = schema.parse(input);
  } catch (error) {
    return errorResult(error);
  }
  try {
    return textResult(await execute(parsed));
  } catch (error) {
    return errorResult(error);
  }
}

function toCallArgs(operation: OperationSpec, parsed: unknown): CallArgs {
  const record = parsed as {
    path: Record<string, string>;
    query?: Record<string, QueryValue>;
    body?: JsonValue;
  };
  const args: CallArgs = { path: record.path };
  if (record.query !== undefined) {
    args.query = record.query;
  }
  if (operation.hasBody && record.body !== undefined) {
    args.body = record.body;
  }
  return args;
}

function describe(operation: OperationSpec): string {
  const verb = operation.method.toLowerCase();
  const resource = operation.operationId.split(".").slice(-1)[0] ?? operation.operationId;
  return `Dataplex ${verb} ${resource} via ${operation.method} ${operation.path} (${operation.operationId}).`;
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return SDK_OPERATIONS.map((operation) => {
    const schema = buildInputSchema(operation);
    return {
      name: toolName(operation.operationId),
      description: describe(operation),
      method: operation.method,
      path: operation.path,
      operationId: operation.operationId,
      inputSchema: schema,
      handler: (input: unknown) =>
        run(schema, input, async (parsed): Promise<JsonValue> =>
          client.request(operation, toCallArgs(operation, parsed))
        ),
    };
  });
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
      const tool = tools.find((entry) => entry.name === name || entry.operationId === name);
      if (!tool) {
        return { content: [{ type: "text", text: `Unknown tool: ${name}` }], isError: true };
      }
      return tool.handler(input);
    },
  };
}

/** Default options derived from the environment when present. */
function defaultOptions(): ClientOptions {
  const token = typeof process !== "undefined" ? process.env?.DATAPLEX_ACCESS_TOKEN : undefined;
  return token ? { accessToken: token } : {};
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new OrchidClient(defaultOptions()));

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OrchidClient(defaultOptions()));

/** Convenience re-export of the operation lookup helper. */
export { findOperation };
