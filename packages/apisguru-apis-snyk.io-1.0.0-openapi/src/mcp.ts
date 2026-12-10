import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  type ClientOptions,
  type RequestInput,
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
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown) => Promise<McpToolResult>;
}

/** Semantic MCP server exposing every operation of the Snyk API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-snyk.io-1.0.0-openapi";
const SERVER_VERSION = "1.0.0";
const PATH_PARAM_RE = /\{([^}]+)\}/g;

const queryValueSchema: z.ZodTypeAny = z.union([
  z.string(),
  z.number(),
  z.boolean(),
  z.array(z.union([z.string(), z.number(), z.boolean()])),
]);

const inputSchema: z.ZodTypeAny = z
  .object({
    path: z
      .record(z.union([z.string(), z.number()]))
      .optional()
      .describe("Path parameters substituted into {placeholder} segments"),
    query: z.record(queryValueSchema).optional().describe("Query string parameters"),
    body: z.unknown().optional().describe("JSON request body"),
    headers: z.record(z.string()).optional().describe("Extra request headers"),
  })
  .strict()
  .describe("Input for an OpenAPI operation");

function pathParamNames(path: string): string[] {
  return [...path.matchAll(PATH_PARAM_RE)].map((match) => String(match[1]));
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

function toInput(parsed: z.infer<typeof inputSchema>): RequestInput {
  const input: RequestInput = {};
  if (parsed.path !== undefined) input.path = parsed.path;
  if (parsed.query !== undefined) input.query = parsed.query;
  if (parsed.body !== undefined) input.body = parsed.body;
  if (parsed.headers !== undefined) input.headers = parsed.headers;
  return input;
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return SDK_ENDPOINTS.map((endpoint) => {
    const pathParams = pathParamNames(endpoint.path);
    const pathHint = pathParams.length > 0 ? ` Path parameters: ${pathParams.join(", ")}.` : "";
    return {
      name: endpoint.operationId,
      description: `${endpoint.operationId}: ${endpoint.method} ${endpoint.path}.${pathHint}`,
      method: endpoint.method,
      path: endpoint.path,
      operationId: endpoint.operationId,
      inputSchema,
      handler: async (input: unknown): Promise<McpToolResult> => {
        const result = inputSchema.safeParse(input);
        if (!result.success) {
          return errorResult(result.error);
        }
        try {
          return textResult(await client.request(endpoint.method, endpoint.path, toInput(result.data)));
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

export type { ClientOptions, RequestInput };
