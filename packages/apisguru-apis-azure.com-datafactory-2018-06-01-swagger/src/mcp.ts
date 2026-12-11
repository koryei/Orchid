import { z } from "zod";
import { ApiError, type CallOptions, DataFactoryClient } from "./client";
import { ENDPOINT_TABLE, type EndpointRow, pathParams, toolName } from "./endpoints/index";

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

/** Zod object schema shape accepted as a tool input schema. */
export type ToolSchema = z.ZodObject<z.ZodRawShape>;

/** A semantic MCP tool bound to one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: ToolSchema;
  readonly handler: (input: unknown) => Promise<McpToolResult>;
}

/** Semantic MCP server exposing every operation of the Data Factory API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: ToolSchema }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-datafactory-2018-06-01-swagger";
const SERVER_VERSION = "0.0.1";

/** Query-string value types accepted by the generated schemas. */
const queryValueSchema = z.union([z.string(), z.number(), z.boolean()]);

/** Build the input schema for a row from its path placeholders. */
export function schemaFor(row: EndpointRow): ToolSchema {
  const shape: z.ZodRawShape = {};
  for (const name of pathParams(row.path)) {
    shape[name] = z
      .union([z.string().min(1), z.number()])
      .describe(`Path parameter {${name}} of ${row.method} ${row.path}`);
  }
  shape.query = z
    .record(queryValueSchema)
    .optional()
    .describe("Query-string parameters (api-version defaults to 2018-06-01)");
  shape.body = z.unknown().optional().describe("JSON request body, when the operation accepts one");
  shape.headers = z.record(z.string()).optional().describe("Extra request headers");
  return z.object(shape);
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

function buildTool(client: DataFactoryClient, row: EndpointRow): McpTool {
  const schema = schemaFor(row);
  const names = pathParams(row.path);
  return {
    name: toolName(row.operationId),
    description: `${row.method} ${row.path} — ${row.operationId}`,
    method: row.method,
    path: row.path,
    operationId: row.operationId,
    inputSchema: schema,
    handler: async (input: unknown): Promise<McpToolResult> => {
      const parsed = schema.safeParse(input);
      if (!parsed.success) {
        return errorResult(new Error(`Invalid input for ${row.operationId}: ${parsed.error.message}`));
      }
      const data = parsed.data;
      const params: Record<string, string | number> = {};
      for (const name of names) {
        const value = data[name];
        if (typeof value === "string" || typeof value === "number") {
          params[name] = value;
        }
      }
      const options: CallOptions = {};
      const query = data.query;
      if (query !== undefined) {
        options.query = query;
      }
      if (data.body !== undefined) {
        options.body = data.body;
      }
      const headers = data.headers;
      if (headers !== undefined) {
        options.headers = headers;
      }
      try {
        return textResult(await client.call(row.method, row.path, params, options));
      } catch (error) {
        return errorResult(error);
      }
    },
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: DataFactoryClient): readonly McpTool[] {
  return ENDPOINT_TABLE.map((row) => buildTool(client, row));
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: DataFactoryClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new DataFactoryClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new DataFactoryClient());
