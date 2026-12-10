import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  pathParamNames,
  type ClientOptions,
  type EndpointSpec,
  type RequestOptions,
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

/** Semantic MCP server exposing every operation of the GitHub v3 REST API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-github.com-ghes-2.19-1.1.4-openapi";
const SERVER_VERSION = "1.1.4";

const scalar = z.union([z.string(), z.number(), z.boolean()]);

const operationInputSchema = z
  .object({
    pathParams: z
      .record(z.string(), z.union([z.string(), z.number()]))
      .optional()
      .describe("Values for the {placeholder} segments of the path template"),
    query: z.record(z.string(), scalar.nullable()).optional().describe("Query-string parameters"),
    body: z.unknown().optional().describe("JSON request body (ignored for GET and HEAD)"),
    headers: z.record(z.string(), z.string()).optional().describe("Extra request headers"),
  })
  .strict();

/** Convert an OpenAPI `operationId` into a snake_case MCP tool name. */
export function toolNameFor(operationId: string): string {
  return operationId
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");
}

function describeEndpoint(endpoint: EndpointSpec): string {
  const params = pathParamNames(endpoint.path);
  const required = params.length > 0 ? ` Required pathParams: ${params.join(", ")}.` : "";
  return `${endpoint.method} ${endpoint.path} (${endpoint.operationId}).${required}`;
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

async function execute(
  client: OrchidClient,
  endpoint: EndpointSpec,
  input: unknown
): Promise<McpToolResult> {
  const parsed = operationInputSchema.safeParse(input ?? {});
  if (!parsed.success) {
    return errorResult(parsed.error);
  }
  const options: RequestOptions = {};
  if (parsed.data.pathParams) options.pathParams = parsed.data.pathParams;
  if (parsed.data.query) options.query = parsed.data.query;
  if (parsed.data.body !== undefined) options.body = parsed.data.body;
  if (parsed.data.headers) options.headers = parsed.data.headers;
  try {
    return textResult(await client.request(endpoint.method, endpoint.path, options));
  } catch (error) {
    return errorResult(error);
  }
}

function buildTool(client: OrchidClient, endpoint: EndpointSpec): McpTool {
  return {
    name: toolNameFor(endpoint.operationId),
    description: describeEndpoint(endpoint),
    method: endpoint.method,
    path: endpoint.path,
    operationId: endpoint.operationId,
    inputSchema: operationInputSchema,
    handler: (input) => execute(client, endpoint, input),
  };
}

/** Build the MCP tool catalogue (100% of OpenAPI operations) bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return SDK_ENDPOINTS.map((endpoint) => buildTool(client, endpoint));
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: OrchidClient): McpServer {
  const tools = createMcpTools(client);
  const byName = new Map(tools.map((tool) => [tool.name, tool]));
  return {
    name: SERVER_NAME,
    version: SERVER_VERSION,
    tools,
    listTools: () =>
      tools.map((tool) => ({ name: tool.name, description: tool.description, inputSchema: tool.inputSchema })),
    callTool: async (name, input) => {
      const tool = byName.get(name);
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
