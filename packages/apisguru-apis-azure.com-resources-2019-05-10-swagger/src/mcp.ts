import { z } from "zod";
import {
  ApiError,
  ENDPOINT_ROWS,
  OrchidClient,
  type ClientOptions,
  type EndpointRow,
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

/** Semantic MCP server exposing every operation of the Azure Resource Management API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-resources-2019-05-10-swagger";
const SERVER_VERSION = "0.0.1";
const PLACEHOLDER = /\{([^{}]+)\}/g;

const queryValueSchema = z.union([z.string(), z.number(), z.boolean()]);

const baseShape = {
  query: z
    .record(queryValueSchema)
    .optional()
    .describe("Query-string parameters such as $top, $filter, $expand or api-version"),
  headers: z.record(z.string()).optional().describe("Extra HTTP headers for this call"),
  body: z.unknown().optional().describe("JSON request body for write operations"),
};

function pathParamNames(path: string): readonly string[] {
  const names: string[] = [];
  for (const match of path.matchAll(PLACEHOLDER)) {
    const name = match[1];
    if (name !== undefined && !names.includes(name)) {
      names.push(name);
    }
  }
  return names;
}

function toSnakeCase(value: string): string {
  return value
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .replace(/[^A-Za-z0-9]+/g, "_")
    .toLowerCase()
    .replace(/^_+|_+$/g, "");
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

function buildSchema(path: string): z.ZodObject<z.ZodRawShape, "strict"> {
  const shape: z.ZodRawShape = { ...baseShape };
  for (const name of pathParamNames(path)) {
    shape[name] = z.string().min(1).describe(`Path parameter {${name}}`);
  }
  return z.object(shape).strict();
}

function buildTool(client: OrchidClient, row: EndpointRow): McpTool {
  const [method, path, operationId] = row;
  const names = pathParamNames(path);
  const schema = buildSchema(path);
  const pathHint = names.length > 0 ? ` Path parameters: ${names.join(", ")}.` : "";
  const name = toSnakeCase(operationId);
  return {
    name,
    description: `${operationId}: ${method} ${path}.${pathHint}`,
    method,
    path,
    operationId,
    inputSchema: schema,
    handler: async (input) => {
      const parsed = schema.safeParse(input);
      if (!parsed.success) {
        return errorResult(parsed.error);
      }
      const data = parsed.data as Record<string, unknown>;
      const pathParams: Record<string, string> = {};
      for (const param of names) {
        pathParams[param] = String(data[param]);
      }
      const query: Record<string, QueryValue> = {};
      const rawQuery = data["query"];
      if (rawQuery !== undefined && rawQuery !== null) {
        for (const [key, value] of Object.entries(rawQuery as Record<string, QueryValue>)) {
          query[key] = value;
        }
      }
      const headers: Record<string, string> = {};
      const rawHeaders = data["headers"];
      if (rawHeaders !== undefined && rawHeaders !== null) {
        for (const [key, value] of Object.entries(rawHeaders as Record<string, string>)) {
          headers[key] = value;
        }
      }
      try {
        const result = await client.call(method, path, {
          pathParams,
          query,
          headers,
          body: data["body"],
        });
        return textResult(result);
      } catch (error) {
        return errorResult(error);
      }
    },
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return ENDPOINT_ROWS.map((row) => buildTool(client, row));
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: OrchidClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new OrchidClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OrchidClient());

export type { ClientOptions };
