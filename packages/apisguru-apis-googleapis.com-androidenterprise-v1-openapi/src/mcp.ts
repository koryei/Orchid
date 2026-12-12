import { z } from "zod";
import {
  bodySchema,
  pathParamSchema,
  querySchema,
  safeText,
} from "@factory/core/kits/apisguru-apis-googleapis.com-androidenterprise-v1-openapi/mcp-guards";
import {
  pathParamNames,
  toolName,
  type EndpointSpec,
} from "@factory/core/kits/apisguru-apis-googleapis.com-androidenterprise-v1-openapi/endpoint-table";
import {
  ApiError,
  type ClientOptions,
  type JsonObject,
  type PathParams,
  type QueryParams,
  type RequestBody,
} from "./client";
import { OrchidClient, SDK_ENDPOINTS } from "./client";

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

/** Semantic MCP server exposing every operation of the Google Play EMM API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-androidenterprise-v1-openapi";
const SERVER_VERSION = "0.0.1";

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data ?? {});
  return { content: [{ type: "text", text: safeText(text) }] };
}

function errorResult(error: unknown): McpToolResult {
  const raw = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: `${status >= 400 ? `${status}: ` : ""}${safeText(raw)}` }],
    isError: true,
  };
}

/** Builds one tool: path parameters, optional query and optional body. */
function buildTool(endpoint: EndpointSpec, client: OrchidClient): McpTool {
  const paramNames = pathParamNames(endpoint.path);
  const shape: z.ZodRawShape = {};
  for (const name of paramNames) {
    shape[name] = pathParamSchema(name);
  }
  shape.query = querySchema.optional().describe("Query string parameters (see the OpenAPI document)");
  shape.body = bodySchema.optional().describe("JSON request body for operations that accept one");
  const schema = z.object(shape).strict();

  return {
    name: toolName(endpoint.operationId),
    description: `${endpoint.method} ${endpoint.path} (${endpoint.operationId})`,
    method: endpoint.method,
    path: endpoint.path,
    operationId: endpoint.operationId,
    inputSchema: schema,
    handler: async (input: unknown): Promise<McpToolResult> => {
      const parsed = schema.safeParse(input);
      if (!parsed.success) {
        return errorResult(parsed.error);
      }
      const values = parsed.data as Record<string, unknown>;
      const pathParams: PathParams = {};
      for (const name of paramNames) {
        pathParams[name] = String(values[name]);
      }
      const query = values.query as QueryParams | undefined;
      const body = values.body as RequestBody;
      try {
        const data = await client.call<JsonObject>(endpoint.method, endpoint.path, { pathParams, query, body });
        return textResult(data);
      } catch (error) {
        return errorResult(error);
      }
    },
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return SDK_ENDPOINTS.map((endpoint) => buildTool(endpoint, client));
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
        return { content: [{ type: "text", text: `Unknown tool: ${safeText(name)}` }], isError: true };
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
