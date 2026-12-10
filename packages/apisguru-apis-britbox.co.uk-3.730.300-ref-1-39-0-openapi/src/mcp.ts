import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  type ClientOptions,
  type EndpointSpec,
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

/** Semantic MCP server exposing every operation of the Rocket Services API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-britbox.co.uk-3.730.300-ref-1-39-0-openapi";
const SERVER_VERSION = "3.730.300";

const queryScalar = z.union([z.string(), z.number(), z.boolean()]);
const queryValue = z.union([queryScalar, z.array(z.union([z.string(), z.number()]))]);

/** Strict envelope shared by every tool: path parameters, query, body and headers. */
const callSchema = z
  .object({
    pathParams: z
      .record(z.string(), z.union([z.string().min(1), z.number()]))
      .optional()
      .describe("Values for the templated path parameters of the operation"),
    query: z
      .record(z.string(), queryValue)
      .optional()
      .describe("Query string parameters, e.g. { page: 1, page_size: 12 }"),
    body: z.unknown().optional().describe("JSON request body for operations that accept one"),
    headers: z.record(z.string(), z.string()).optional().describe("Extra request headers"),
  })
  .strict();

/** Input accepted by every MCP tool handler. */
export type McpToolInput = z.infer<typeof callSchema>;

const PARAM = /\{(\w+)\}/g;

function pathParamsOf(path: string): string[] {
  return Array.from(path.matchAll(PARAM), (match) => match[1] ?? "").filter((name) => name.length > 0);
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

function toolName(endpoint: EndpointSpec): string {
  return endpoint.operationId
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .replace(/[^A-Za-z0-9]+/g, "_")
    .toLowerCase()
    .replace(/^_+|_+$/g, "");
}

function describeTool(endpoint: EndpointSpec): string {
  const params = pathParamsOf(endpoint.path);
  const suffix = params.length > 0 ? ` Path parameters: ${params.join(", ")}.` : "";
  return `${endpoint.method} ${endpoint.path} (${endpoint.operationId}).${suffix}`;
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return SDK_ENDPOINTS.map((endpoint) => ({
    name: toolName(endpoint),
    description: describeTool(endpoint),
    method: endpoint.method,
    path: endpoint.path,
    operationId: endpoint.operationId,
    inputSchema: callSchema,
    handler: async (input: unknown): Promise<McpToolResult> => {
      const parsed = callSchema.safeParse(input ?? {});
      if (!parsed.success) {
        return errorResult(parsed.error);
      }
      const { pathParams, query, body, headers } = parsed.data;
      try {
        const data = await client.call(endpoint.method, endpoint.path, {
          pathParams: pathParams as Record<string, string | number> | undefined,
          query: query as Record<string, QueryValue> | undefined,
          body,
          headers,
        });
        return textResult(data);
      } catch (error) {
        return errorResult(error);
      }
    },
  }));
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
