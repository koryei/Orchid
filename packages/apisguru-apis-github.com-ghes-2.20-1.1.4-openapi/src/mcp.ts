import { z } from "zod";
import { ApiError, OrchidClient, type ClientOptions } from "./client";
import { ENDPOINT_TABLE, type EndpointRecord } from "./endpoints";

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

/** Value accepted for an MCP path parameter. */
const pathValueSchema = z.union([z.string(), z.number(), z.boolean()]);

/** Value accepted for an MCP query parameter. */
const queryValueSchema = z.union([
  z.string(),
  z.number(),
  z.boolean(),
  z.array(z.union([z.string(), z.number()])),
  z.null(),
]);

/** Strict input schema shared by every generated MCP tool. */
export const mcpInputSchema = z
  .object({
    pathParams: z
      .record(z.string(), pathValueSchema)
      .optional()
      .describe("Values for the {placeholders} of the OpenAPI path template"),
    query: z
      .record(z.string(), queryValueSchema)
      .optional()
      .describe("Query-string parameters for the operation"),
    body: z.unknown().optional().describe("JSON request body for write operations"),
    headers: z.record(z.string(), z.string()).optional().describe("Extra request headers"),
  })
  .strict();

/** Parsed MCP tool input. */
export type McpToolInput = z.infer<typeof mcpInputSchema>;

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

/** Semantic MCP server exposing every operation of the REST API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-github.com-ghes-2.20-1.1.4-openapi";
const SERVER_VERSION = "0.0.1";

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data);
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

/** Turn an OpenAPI operationId into a stable snake_case MCP tool name. */
export function toolNameFor(operationId: string, index: number, taken: Set<string>): string {
  const base = operationId
    .replace(/[^A-Za-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .toLowerCase();
  const candidate = base.length > 0 ? base : `operation_${index}`;
  if (!taken.has(candidate)) {
    taken.add(candidate);
    return candidate;
  }
  let suffix = 2;
  while (taken.has(`${candidate}_${suffix}`)) {
    suffix += 1;
  }
  const unique = `${candidate}_${suffix}`;
  taken.add(unique);
  return unique;
}

/** Build one MCP tool per OpenAPI operation, bound to an SDK client. */
export function createMcpTools(client: OrchidClient, endpoints: readonly EndpointRecord[] = ENDPOINT_TABLE): readonly McpTool[] {
  const taken = new Set<string>();
  return endpoints.map((endpoint, index) => {
    const name = toolNameFor(endpoint.operationId, index, taken);
    return {
      name,
      description: `${endpoint.operationId}: ${endpoint.method} ${endpoint.path}`,
      method: endpoint.method,
      path: endpoint.path,
      operationId: endpoint.operationId,
      inputSchema: mcpInputSchema,
      handler: async (input: unknown): Promise<McpToolResult> => {
        const parsed = mcpInputSchema.safeParse(input);
        if (!parsed.success) {
          return errorResult(parsed.error);
        }
        try {
          const data = await client.request<unknown>(endpoint.method, endpoint.path, {
            pathParams: parsed.data.pathParams,
            query: parsed.data.query,
            body: parsed.data.body,
            headers: parsed.data.headers,
          });
          return textResult(data);
        } catch (error) {
          return errorResult(error);
        }
      },
    };
  });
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
