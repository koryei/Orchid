import { z } from "zod";
import {
  ApiError,
  SDK_ENDPOINTS,
  OrchidClient,
  type ClientOptions,
  type EndpointSpec,
  type JsonObject,
  type PathValue,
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

/** Semantic MCP server exposing every operation of the GitHub REST API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-github.com-ghes-3.7-1.1.4-openapi";
const SERVER_VERSION = "1.1.4";

const pathParamValue = z.union([z.string().min(1), z.number()]);
const queryValue = z.union([z.string(), z.number(), z.boolean()]);
const jsonBody = z.record(z.string(), z.unknown());

const inputSchema = z
  .object({
    pathParams: z.record(z.string(), pathParamValue).optional(),
    query: z.record(z.string(), queryValue).optional(),
    body: z.union([jsonBody, z.array(z.unknown()), z.string()]).optional(),
    headers: z.record(z.string(), z.string()).optional(),
  })
  .strict();

type ToolInput = z.infer<typeof inputSchema>;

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

/** Build one MCP tool from an endpoint descriptor. */
function buildTool(client: OrchidClient, endpoint: EndpointSpec): McpTool {
  return {
    name: endpoint.operationId,
    description: `${endpoint.method} ${endpoint.path} (${endpoint.operationId}) on the GitHub Enterprise Server REST API.`,
    method: endpoint.method,
    path: endpoint.path,
    operationId: endpoint.operationId,
    inputSchema,
    handler: async (input: unknown): Promise<McpToolResult> => {
      let parsed: ToolInput;
      try {
        parsed = inputSchema.parse(input ?? {});
      } catch (error) {
        return errorResult(error);
      }
      try {
        const data = await client.request(endpoint.method, endpoint.path, {
          pathParams: parsed.pathParams as Record<string, PathValue> | undefined,
          query: parsed.query as Record<string, QueryValue> | undefined,
          body: parsed.body as JsonObject | undefined,
          headers: parsed.headers,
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
