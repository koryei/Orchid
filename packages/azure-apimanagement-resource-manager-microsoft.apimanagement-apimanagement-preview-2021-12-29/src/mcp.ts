import { z } from "zod";
import {
  ApiError,
  ApiManagementClient,
  OPERATIONS,
  SERVICE_SCOPE_PARAMS,
  type ClientOptions,
  type OperationInput,
  type OperationSpec,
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

/** Semantic MCP server exposing every operation of the API Management API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2021-12-29";
const SERVER_VERSION = "0.0.1";

const BOOLEAN_QUERY = new Set([
  "expandApiVersionSet",
  "deleteRevisions",
  "force",
  "expandCommentsAttachments",
  "includeNotTaggedOperations",
]);

const NUMERIC_QUERY = new Set(["$top", "$skip"]);

function querySchema(name: string): z.ZodTypeAny {
  if (BOOLEAN_QUERY.has(name)) {
    return z.union([z.boolean(), z.enum(["true", "false"])]).optional().describe(`Query parameter ${name}.`);
  }
  if (NUMERIC_QUERY.has(name)) {
    return z.union([z.number().int().nonnegative(), z.string().min(1)]).optional().describe(`Query parameter ${name}.`);
  }
  return z.string().min(1).optional().describe(`Query parameter ${name}.`);
}

function buildShape(operation: OperationSpec): z.ZodRawShape {
  const shape: z.ZodRawShape = {};
  for (const name of SERVICE_SCOPE_PARAMS) {
    shape[name] = z.string().min(1).optional().describe(`Path parameter ${name} (client default when omitted).`);
  }
  for (const name of operation.pathParams) {
    if (SERVICE_SCOPE_PARAMS.includes(name)) {
      continue;
    }
    shape[name] = z.string().min(1).describe(`Path parameter ${name}.`);
  }
  for (const name of operation.queryParams) {
    shape[name] = querySchema(name);
  }
  if (operation.hasBody) {
    shape["body"] = z.unknown().describe("JSON request body.");
  }
  shape["ifMatch"] = z.string().min(1).optional().describe("Value for the If-Match header (ETag).");
  return shape;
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

function toOperationInput(operation: OperationSpec, data: Record<string, unknown>): OperationInput {
  const pathParams: Record<string, string | number> = {};
  for (const name of operation.pathParams) {
    const value = data[name];
    if (typeof value === "string" || typeof value === "number") {
      pathParams[name] = value;
    }
  }
  const query: Record<string, string | number | boolean> = {};
  for (const name of operation.queryParams) {
    const value = data[name];
    if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
      query[name] = value;
    }
  }
  const input: {
    pathParams: Record<string, string | number>;
    query: Record<string, string | number | boolean>;
    body?: unknown;
    ifMatch?: string;
  } = { pathParams, query };
  if (operation.hasBody && data["body"] !== undefined) {
    input.body = data["body"];
  }
  if (typeof data["ifMatch"] === "string") {
    input.ifMatch = data["ifMatch"];
  }
  return input;
}

function buildTool(client: ApiManagementClient, operation: OperationSpec): McpTool {
  const schema = z.object(buildShape(operation)).strict();
  return {
    name: operation.name,
    description: operation.description,
    method: operation.method,
    path: operation.path,
    operationId: operation.operationId,
    inputSchema: schema,
    handler: async (input: unknown): Promise<McpToolResult> => {
      const parsed = schema.safeParse(input ?? {});
      if (!parsed.success) {
        return errorResult(new Error(parsed.error.issues.map((issue) => `${issue.path.join(".") || "input"}: ${issue.message}`).join("; ")));
      }
      const data: Record<string, unknown> = parsed.data;
      try {
        return textResult(await client.invoke(operation, toOperationInput(operation, data)));
      } catch (error) {
        return errorResult(error);
      }
    },
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client (100% of OpenAPI operations). */
export function createMcpTools(client: ApiManagementClient): readonly McpTool[] {
  return OPERATIONS.map((operation) => buildTool(client, operation));
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: ApiManagementClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new ApiManagementClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new ApiManagementClient());

export type { ClientOptions };
