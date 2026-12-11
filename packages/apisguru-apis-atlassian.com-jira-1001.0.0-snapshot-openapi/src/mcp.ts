import { z } from "zod";
import {
  ApiError,
  JiraClient,
  SDK_ENDPOINTS,
  type ClientOptions,
  type PathParams,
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

/** Semantic MCP server exposing every operation of the Jira Cloud REST API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-atlassian.com-jira-1001.0.0-snapshot-openapi";
const SERVER_VERSION = "1001.0.0";

const scalar = z.union([z.string(), z.number(), z.boolean()]);

/** Strict input schema shared by every generated tool. */
const inputSchema = z
  .object({
    pathParams: z
      .record(scalar)
      .optional()
      .describe("Values for {placeholder} path segments, keyed by parameter name"),
    query: z.record(scalar).optional().describe("Query string parameters"),
    body: z.unknown().optional().describe("JSON request body"),
    headers: z.record(z.string()).optional().describe("Extra request headers"),
  })
  .strict();

type ToolInput = z.infer<typeof inputSchema>;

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

async function run(input: unknown, execute: (parsed: ToolInput) => Promise<unknown>): Promise<McpToolResult> {
  let parsed: ToolInput;
  try {
    parsed = inputSchema.parse(input);
  } catch (error) {
    return errorResult(error);
  }
  try {
    return textResult(await execute(parsed));
  } catch (error) {
    return errorResult(error);
  }
}

/** Build the MCP tool catalogue bound to a specific SDK client (100% of endpoints). */
export function createMcpTools(client: JiraClient): readonly McpTool[] {
  return SDK_ENDPOINTS.map((endpoint) => ({
    name: endpoint.operationId,
    description: `${endpoint.method} ${endpoint.path} — Jira Cloud REST API operation.`,
    method: endpoint.method,
    path: endpoint.path,
    operationId: endpoint.operationId,
    inputSchema,
    handler: (input: unknown) =>
      run(input, (parsed) =>
        client.request(endpoint.method, endpoint.path, {
          pathParams: parsed.pathParams as PathParams | undefined,
          query: parsed.query as Record<string, QueryValue> | undefined,
          body: parsed.body,
          headers: parsed.headers,
        })
      ),
  }));
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: JiraClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new JiraClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new JiraClient());

export type { ClientOptions };
