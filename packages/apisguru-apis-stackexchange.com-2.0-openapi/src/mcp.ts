import { z } from "zod";
import {
  ApiError,
  SDK_ENDPOINTS,
  StackExchangeClient,
  endpointPathParams,
  type ClientOptions,
  type EndpointSpec,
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

/** Parsed input shared by every generated tool schema. */
export interface ToolInput {
  readonly path: Readonly<Record<string, PathValue>>;
  readonly query: Readonly<Record<string, QueryValue>>;
}

/** A semantic MCP tool bound to one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<ToolInput>;
  readonly handler: (input: unknown) => Promise<McpToolResult>;
}

/** Semantic MCP server exposing every operation of the Stack Exchange API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodType<ToolInput> }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-stackexchange.com-2.0-openapi";
const SERVER_VERSION = "2.0.0";

const pathValue = z.union([z.string().min(1).max(255), z.number()]);
const queryValue = z.union([z.string(), z.number(), z.boolean()]);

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

/** Build the strict Zod schema of one operation from its path template. */
export function buildInputSchema(endpoint: EndpointSpec): z.ZodType<ToolInput> {
  const names = endpointPathParams(endpoint);
  const pathShape: Record<string, z.ZodTypeAny> = {};
  for (const name of names) {
    pathShape[name] = pathValue.describe(`Path parameter {${name}}`);
  }
  const shape: Record<string, z.ZodTypeAny> = {
    path: z.object(pathShape).strict().default({}),
    query: z.record(z.string(), queryValue).default({}),
  };
  const schema = z.object(shape).strict();
  return schema as unknown as z.ZodType<ToolInput>;
}

function buildTool(client: StackExchangeClient, endpoint: EndpointSpec): McpTool {
  const schema = buildInputSchema(endpoint);
  const params = endpointPathParams(endpoint);
  const paramText = params.length > 0 ? ` Path parameters: ${params.join(", ")}.` : "";
  return {
    name: endpoint.operationId,
    description: `${endpoint.method} ${endpoint.path} (${endpoint.operationId}).${paramText} Query parameters such as site, page and filter are passed in "query".`,
    method: endpoint.method,
    path: endpoint.path,
    operationId: endpoint.operationId,
    inputSchema: schema,
    handler: async (input: unknown): Promise<McpToolResult> => {
      const parsed = schema.safeParse(input);
      if (!parsed.success) {
        return errorResult(new Error(parsed.error.issues.map((issue) => issue.message).join("; ")));
      }
      try {
        const data = await client.request<unknown>(endpoint.method, endpoint.path, {
          path: parsed.data.path,
          query: parsed.data.query,
        });
        return textResult(data);
      } catch (error) {
        return errorResult(error);
      }
    },
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: StackExchangeClient): readonly McpTool[] {
  return SDK_ENDPOINTS.map((endpoint) => buildTool(client, endpoint));
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: StackExchangeClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new StackExchangeClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new StackExchangeClient());

export type { ClientOptions };
