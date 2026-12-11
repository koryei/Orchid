import { z } from "zod";
import {
  ApiError,
  SDK_ENDPOINTS,
  ServiceUsageClient,
  type ClientOptions,
  type QueryValue,
} from "./client";
import { pathParams, toolName, type EndpointSpec } from "./endpoints";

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

/** Semantic MCP server exposing every operation of the Service Usage API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-serviceusage-v1beta1-openapi";
const SERVER_VERSION = "v1beta1";

/** Resource-name segment used by every path parameter of this API. */
const resourceName = (label: string): z.ZodString =>
  z
    .string()
    .min(1)
    .max(1024)
    .describe(`${label} resource name, e.g. projects/123/services/serviceusage.googleapis.com`);

const queryValue = z.union([z.string(), z.number(), z.boolean()]);

/**
 * Build a strict Zod schema for one endpoint: one required field per path
 * parameter, optional documented query parameters, and an optional body.
 */
export function schemaFor(endpoint: EndpointSpec): z.ZodTypeAny {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const name of pathParams(endpoint.path)) {
    shape[name] = resourceName(name);
  }
  shape.query = z.record(z.string(), queryValue).optional().describe("Query parameters");
  if (endpoint.method !== "GET" && endpoint.method !== "DELETE") {
    shape.body = z.unknown().optional().describe("JSON request body");
  }
  return z.object(shape).strict();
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

/** Execute one endpoint through the SDK after validating the tool input. */
async function execute(
  client: ServiceUsageClient,
  endpoint: EndpointSpec,
  schema: z.ZodTypeAny,
  input: unknown
): Promise<McpToolResult> {
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return errorResult(new Error(parsed.error.issues.map((issue) => issue.message).join("; ")));
  }
  const data = parsed.data as Record<string, unknown>;
  const params: Record<string, string> = {};
  for (const name of pathParams(endpoint.path)) {
    params[name] = String(data[name]);
  }
  const query = (data.query ?? {}) as Record<string, QueryValue>;
  try {
    const response = await client.request(endpoint.method, endpoint.path, {
      params,
      query,
      body: data.body,
    });
    return textResult(response);
  } catch (error) {
    return errorResult(error);
  }
}

function describe(endpoint: EndpointSpec): string {
  return `${endpoint.method} ${endpoint.path} (${endpoint.operationId}) of the Service Usage API v1beta1.`;
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: ServiceUsageClient): readonly McpTool[] {
  return SDK_ENDPOINTS.map((endpoint: EndpointSpec) => {
    const schema = schemaFor(endpoint);
    return {
      name: toolName(endpoint.operationId),
      description: describe(endpoint),
      method: endpoint.method,
      path: endpoint.path,
      operationId: endpoint.operationId,
      inputSchema: schema,
      handler: (input: unknown) => execute(client, endpoint, schema, input),
    };
  });
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: ServiceUsageClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new ServiceUsageClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new ServiceUsageClient());

export type { ClientOptions };
