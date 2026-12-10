import { z } from "zod";
import { ApiError, RudderClient, SDK_ENDPOINTS, type ClientOptions, type EndpointSpec } from "./client";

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

/** Semantic MCP server exposing every operation of the Rudder API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-rudder.example.local-17-openapi";
const SERVER_VERSION = "0.0.1";

const scalar = z.union([z.string(), z.number(), z.boolean()]);

const pathParamsSchema = z
  .record(z.string(), z.union([scalar, z.array(scalar)]))
  .optional()
  .describe("Values for {placeholder} path segments, keyed by placeholder name");

const queryParamsSchema = z
  .record(z.string(), z.union([scalar, z.array(scalar)]))
  .optional()
  .describe("Query-string parameters, arrays are sent as repeated keys");

const requestSchema = z
  .object({
    path: pathParamsSchema,
    query: queryParamsSchema,
    body: z.unknown().optional().describe("JSON request body for POST/PUT operations"),
    headers: z.record(z.string(), z.string()).optional().describe("Extra request headers"),
  })
  .strict();

const textResult = (data: unknown): McpToolResult => ({
  content: [{ type: "text", text: typeof data === "string" ? data : JSON.stringify(data) }],
});

const errorResult = (error: unknown): McpToolResult => {
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
};

async function run<Schema extends z.ZodTypeAny, Out>(
  schema: Schema,
  input: unknown,
  execute: (parsed: z.infer<Schema>) => Promise<Out>
): Promise<McpToolResult> {
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return errorResult(new Error(parsed.error.issues.map((issue) => issue.message).join("; ")));
  }
  try {
    return textResult(await execute(parsed.data));
  } catch (error) {
    return errorResult(error);
  }
}

/** Snake-case tool name derived from an OpenAPI operation id. */
export function toolName(endpoint: EndpointSpec): string {
  return endpoint.operationId
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .replace(/[^A-Za-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .toLowerCase();
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: RudderClient): readonly McpTool[] {
  return SDK_ENDPOINTS.map((endpoint) => ({
    name: toolName(endpoint),
    description: `${endpoint.operationId}: ${endpoint.method} ${endpoint.path} on the Rudder API.`,
    method: endpoint.method,
    path: endpoint.path,
    operationId: endpoint.operationId,
    inputSchema: requestSchema,
    handler: (input: unknown) =>
      run(requestSchema, input, async (parsed) =>
        client.call(endpoint.method, endpoint.path, {
          path: parsed.path,
          query: parsed.query,
          body: parsed.body,
          headers: parsed.headers,
        })
      ),
  }));
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: RudderClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new RudderClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new RudderClient());

export type { ClientOptions };
