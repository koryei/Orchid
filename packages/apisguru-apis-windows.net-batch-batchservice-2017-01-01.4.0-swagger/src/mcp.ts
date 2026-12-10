import { z } from "zod";
import { ApiError, OrchidClient, SDK_ENDPOINTS, type ClientOptions, type EndpointSpec } from "./client";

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

/** Semantic MCP server exposing every operation of the Azure Batch service API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-windows.net-batch-batchservice-2017-01-01.4.0-swagger";
const SERVER_VERSION = "0.0.1";

const scalarRecordSchema = z.record(z.union([z.string(), z.number(), z.boolean()]));

/** Extract `{name}` placeholders from an OpenAPI path template. */
export function pathParamNames(template: string): string[] {
  const names: string[] = [];
  for (const match of template.matchAll(/\{([^}]+)\}/g)) {
    const name = match[1];
    if (name && !names.includes(name)) {
      names.push(name);
    }
  }
  return names;
}

/** Convert an operationId such as `Task_AddCollection` into `task_add_collection`. */
export function toolNameFor(endpoint: EndpointSpec): string {
  const snake = endpoint.operationId
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .replace(/[^A-Za-z0-9]+/g, "_")
    .toLowerCase();
  const prefix = endpoint.method.toLowerCase();
  return snake.startsWith(prefix) ? snake : `${prefix}_${snake}`;
}

function buildSchema(endpoint: EndpointSpec): z.ZodObject<z.ZodRawShape> {
  const shape: z.ZodRawShape = {};
  for (const name of pathParamNames(endpoint.path)) {
    shape[name] = z.string().min(1).describe(`Path parameter ${name}`);
  }
  shape.query = scalarRecordSchema
    .optional()
    .describe("Query-string parameters, e.g. { 'maxresults': 100, 'timeout': 30 }");
  shape.headers = scalarRecordSchema
    .optional()
    .describe("Additional request headers, e.g. { 'If-Match': '0x8D4100FC46D5BF4' }");
  if (endpoint.method !== "GET" && endpoint.method !== "HEAD") {
    shape.body = z.unknown().optional().describe("JSON request body payload");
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
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
}

function createTool(client: OrchidClient, endpoint: EndpointSpec): McpTool {
  const schema = buildSchema(endpoint);
  const paramNames = pathParamNames(endpoint.path);
  return {
    name: toolNameFor(endpoint),
    description: `${endpoint.method} ${endpoint.path} (${endpoint.operationId})`,
    method: endpoint.method,
    path: endpoint.path,
    operationId: endpoint.operationId,
    inputSchema: schema,
    handler: async (input: unknown): Promise<McpToolResult> => {
      const parsed = schema.safeParse(input);
      if (!parsed.success) {
        return errorResult(new Error(parsed.error.issues.map((issue) => issue.message).join(", ")));
      }
      const values = parsed.data as Record<string, unknown>;
      const pathValues: Record<string, string | number> = {};
      for (const name of paramNames) {
        const value = values[name];
        pathValues[name] = typeof value === "number" ? value : String(value);
      }
      const query = values.query as Record<string, string | number | boolean> | undefined;
      const headers = values.headers as Record<string, string | number | boolean> | undefined;
      try {
        const data = await client.call(endpoint.method, endpoint.path, {
          path: pathValues,
          query,
          headers,
          body: values.body,
        });
        return textResult(data);
      } catch (error) {
        return errorResult(error);
      }
    },
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return SDK_ENDPOINTS.map((endpoint) => createTool(client, endpoint));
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
