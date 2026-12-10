import { z } from "zod";
import { ApiError, OrchidClient, SDK_ENDPOINTS, type ClientOptions } from "./client";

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

/** Semantic MCP server exposing every operation of the Service Fabric Client APIs. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-servicefabric-6.1.2-swagger";
const SERVER_VERSION = "6.1.2";

/** Strict schema for one operation invocation: path params, query params, body, headers. */
const callSchema = z
  .object({
    pathParams: z
      .record(
        z.string(),
        z.union([z.string(), z.number(), z.boolean()]).describe("Value of one {placeholder} path segment")
      )
      .optional()
      .describe("Values for the templated path segments, keyed by placeholder name"),
    query: z
      .record(
        z.string(),
        z
          .union([z.string(), z.number(), z.boolean(), z.array(z.string())])
          .describe("Query parameter value; arrays are joined with commas")
      )
      .optional()
      .describe("Query-string parameters, e.g. api-version, timeout, ContinuationToken"),
    body: z.unknown().optional().describe("JSON request body for operations that accept one"),
    headers: z
      .record(z.string(), z.string())
      .optional()
      .describe("Extra request headers, e.g. Content-Range for chunked uploads"),
    signal: z.instanceof(AbortSignal).optional().describe("Abort signal cancelling the request"),
  })
  .strict();

type CallInput = z.infer<typeof callSchema>;

/** Human readable operation name: `GetClusterHealth` becomes `get_cluster_health`. */
function toolName(operationId: string): string {
  return operationId
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .replace(/([A-Z]+)([A-Z][a-z])/g, "$1_$2")
    .toLowerCase();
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

function describe(method: string, path: string, operationId: string): string {
  return `Service Fabric ${method} ${path} (operationId: ${operationId}).`;
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return SDK_ENDPOINTS.map((endpoint) => ({
    name: toolName(endpoint.operationId),
    description: describe(endpoint.method, endpoint.path, endpoint.operationId),
    method: endpoint.method,
    path: endpoint.path,
    operationId: endpoint.operationId,
    inputSchema: callSchema,
    handler: async (input: unknown): Promise<McpToolResult> => {
      const parsed = callSchema.safeParse(input);
      if (!parsed.success) {
        return errorResult(parsed.error);
      }
      const call: CallInput = parsed.data;
      try {
        const data = await client.call(endpoint.method, endpoint.path, {
          pathParams: call.pathParams as Record<string, string | number> | undefined,
          query: call.query,
          body: call.body,
          headers: call.headers,
          signal: call.signal,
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
  const byName = new Map(tools.map((tool) => [tool.name, tool]));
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
