import { z } from "zod";
import { ApiError, OrchidClient, type ApiResult, type ClientOptions, type RequestBody } from "./client";
import { OPERATIONS, type OperationSpec, type ParamSpec } from "./operations";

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

/** Semantic MCP server exposing every operation of the resource provider. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2023-03-44";
const SERVER_VERSION = "0.0.1";
const PATH_PARAM_PATTERN = /\{([^}]+)\}/g;
const API_VERSION = "api-version";

function snakeCase(operationId: string): string {
  return operationId
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .replace(/_+/g, "_")
    .toLowerCase();
}

function paramSchema(spec: ParamSpec): z.ZodTypeAny {
  const base =
    spec.type === "integer"
      ? z.number().int()
      : spec.type === "boolean"
        ? z.boolean()
        : z.string().min(1);
  const described = base.describe(`${spec.name} ${spec.type} parameter`);
  return spec.required ? described : described.optional();
}

function buildInputSchema(operation: OperationSpec): z.ZodObject<z.ZodRawShape> {
  const shape: z.ZodRawShape = {};
  for (const match of operation.path.matchAll(PATH_PARAM_PATTERN)) {
    const name = match[1];
    if (!name) continue;
    const spec = operation.pathParams.find((entry) => entry.name === name);
    shape[name] = paramSchema(spec ?? { name, type: "string", required: true });
  }
  for (const spec of operation.pathParams) {
    if (!(spec.name in shape)) {
      shape[spec.name] = paramSchema(spec);
    }
  }
  for (const spec of operation.query) {
    if (spec.name === API_VERSION) {
      shape[API_VERSION] = z
        .string()
        .min(1)
        .optional()
        .describe("API version override (defaults to 2023-03-01-preview)");
      continue;
    }
    shape[spec.name] = paramSchema(spec);
  }
  for (const spec of operation.headers) {
    shape[spec.name] = spec.required ? z.string().min(1) : z.string().min(1).optional();
  }
  if (operation.hasBody) {
    shape["body"] = z
      .union([z.record(z.unknown()), z.array(z.unknown()), z.string()])
      .optional()
      .describe("Request body");
  }
  return z.object(shape).strict();
}

function textResult(data: unknown): McpToolResult {
  const text = data === undefined ? "null" : typeof data === "string" ? data : JSON.stringify(data);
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

function toRequestBody(value: unknown): RequestBody | undefined {
  if (value === undefined) {
    return undefined;
  }
  if (typeof value === "string" || Array.isArray(value)) {
    return value;
  }
  if (typeof value === "object" && value !== null) {
    return value as Record<string, unknown>;
  }
  return undefined;
}

interface SplitInput {
  readonly path: Record<string, string>;
  readonly query: Record<string, string>;
  readonly headers: Record<string, string>;
  readonly body: RequestBody | undefined;
}

function splitInput(operation: OperationSpec, parsed: Record<string, unknown>): SplitInput {
  const path: Record<string, string> = {};
  for (const spec of operation.pathParams) {
    const value = parsed[spec.name];
    if (value !== undefined) {
      path[spec.name] = String(value);
    }
  }
  const query: Record<string, string> = {};
  for (const spec of operation.query) {
    const value = parsed[spec.name];
    if (value !== undefined) {
      query[spec.name] = String(value);
    }
  }
  const headers: Record<string, string> = {};
  for (const spec of operation.headers) {
    const value = parsed[spec.name];
    if (value !== undefined) {
      headers[spec.name] = String(value);
    }
  }
  return { path, query, headers, body: toRequestBody(parsed["body"]) };
}

function createTool(client: OrchidClient, operation: OperationSpec): McpTool {
  const inputSchema = buildInputSchema(operation);
  return {
    name: snakeCase(operation.operationId),
    description: `${operation.operationId}: ${operation.method} ${operation.path}`,
    method: operation.method,
    path: operation.path,
    operationId: operation.operationId,
    inputSchema,
    handler: async (input) => {
      const parsed = inputSchema.safeParse(input);
      if (!parsed.success) {
        return errorResult(new Error(parsed.error.issues.map((issue) => issue.message).join("; ")));
      }
      const { path, query, headers, body } = splitInput(operation, parsed.data);
      try {
        const result: ApiResult = await client.invoke(operation.operationId, { path, query, headers, body });
        return textResult(result.body);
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
