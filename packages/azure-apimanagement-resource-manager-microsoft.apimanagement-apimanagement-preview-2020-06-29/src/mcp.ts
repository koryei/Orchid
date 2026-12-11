import { z } from "zod";
import { ApiError, ApiManagementClient, ENDPOINT_ROWS, pathParamNames, type RequestOptions } from "./client";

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

/** Semantic MCP server exposing every ApiManagement operation. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2020-06-29";
const SERVER_VERSION = "0.0.1";

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data ?? { ok: true });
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

/** Build a strict Zod schema from the path parameters of a row. */
function schemaFor(template: string): z.ZodTypeAny {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const name of pathParamNames(template)) {
    shape[name] = z.string().min(1).describe(`Path parameter ${name}`);
  }
  shape.query = z.record(z.union([z.string(), z.number(), z.boolean()])).optional().describe("Query string values");
  shape.body = z.unknown().optional().describe("JSON request body");
  shape.headers = z.record(z.string()).optional().describe("Extra request headers");
  return z.object(shape).strict();
}

/** Tool name derived from the operation id, e.g. Api_Get -> api_get. */
function toolName(operationId: string): string {
  return operationId
    .replace(/[^A-Za-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .toLowerCase();
}

function toRequestOptions(parsed: Record<string, unknown>, template: string): RequestOptions {
  const pathParams: Record<string, string> = {};
  for (const name of pathParamNames(template)) {
    const value = parsed[name];
    if (typeof value === "string") pathParams[name] = value;
  }
  const query = parsed.query as Record<string, string | number | boolean> | undefined;
  const headers = parsed.headers as Record<string, string> | undefined;
  return {
    pathParams,
    ...(query ? { query } : {}),
    ...(headers ? { headers } : {}),
    ...(parsed.body !== undefined ? { body: parsed.body } : {}),
  };
}

function buildTool(client: ApiManagementClient, row: (typeof ENDPOINT_ROWS)[number]): McpTool {
  const schema = schemaFor(row.path);
  return {
    name: toolName(row.operationId),
    description: `${row.method} ${row.path} (${row.operationId})`,
    method: row.method,
    path: row.path,
    operationId: row.operationId,
    inputSchema: schema,
    handler: async (input: unknown): Promise<McpToolResult> => {
      const parsed = schema.safeParse(input ?? {});
      if (!parsed.success) {
        return errorResult(new Error(parsed.error.issues.map((issue) => issue.message).join("; ")));
      }
      try {
        const data = parsed.data as Record<string, unknown>;
        return textResult(await client.call(row.operationId, toRequestOptions(data, row.path)));
      } catch (error) {
        return errorResult(error);
      }
    },
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: ApiManagementClient): readonly McpTool[] {
  return ENDPOINT_ROWS.map((row) => buildTool(client, row));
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
