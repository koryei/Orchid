import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  type ClientOptions,
  type EndpointSpec,
  type PathValue,
  type QueryValue,
  type RequestOptions,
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

/** Name of the MCP server. */
export const MCP_SERVER_NAME = "apisguru-apis-github.com-ghes-2.21-1.1.4-openapi";

/** Version of the MCP server. */
export const MCP_SERVER_VERSION = "0.0.1";

const pathValueSchema: z.ZodType<PathValue> = z.union([z.string(), z.number()]);
const queryValueSchema: z.ZodType<QueryValue> = z.union([z.string(), z.number(), z.boolean(), z.null()]);

const sharedInputShape = {
  query: z.record(queryValueSchema).optional().describe("Query-string parameters"),
  headers: z.record(z.string()).optional().describe("Extra request headers"),
  body: z.unknown().optional().describe("JSON request body"),
};

/** Every `{placeholder}` name appearing in an OpenAPI path template. */
export function pathParamNames(path: string): string[] {
  const names: string[] = [];
  for (const match of path.matchAll(/\{([^}]+)\}/g)) {
    const name = match[1];
    if (name !== undefined) {
      names.push(name);
    }
  }
  return names;
}

/** Build a strict Zod input schema for one endpoint (path params are required). */
export function buildInputSchema(path: string): z.ZodObject<z.ZodRawShape> {
  const shape: Record<string, z.ZodTypeAny> = { ...sharedInputShape };
  for (const name of pathParamNames(path)) {
    shape[name] = pathValueSchema.describe(`Path parameter ${name}`);
  }
  return z.object(shape).strict();
}

/** Derive a stable, unique MCP tool name from an operation. */
export function toolName(endpoint: EndpointSpec): string {
  const slug = endpoint.operationId.replace(/[^A-Za-z0-9]+/g, "_").replace(/^_+|_+$/g, "");
  return `${slug}_${endpoint.method.toLowerCase()}`;
}

function textResult(data: unknown): McpToolResult {
  if (data === undefined) {
    return { content: [{ type: "text", text: "ok" }] };
  }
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

function toRequestOptions(parsed: Record<string, unknown>, path: string): RequestOptions {
  const pathParams: Record<string, PathValue> = {};
  for (const name of pathParamNames(path)) {
    const value = parsed[name];
    if (typeof value === "string" || typeof value === "number") {
      pathParams[name] = value;
    }
  }
  const options: RequestOptions = { pathParams };
  if (parsed.query !== undefined) {
    options.query = parsed.query as Record<string, QueryValue>;
  }
  if (parsed.headers !== undefined) {
    options.headers = parsed.headers as Record<string, string>;
  }
  if (parsed.body !== undefined) {
    options.body = parsed.body;
  }
  return options;
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(
  client: OrchidClient,
  endpoints: readonly EndpointSpec[] = SDK_ENDPOINTS
): readonly McpTool[] {
  const usedNames = new Set<string>();
  return endpoints.map((endpoint) => {
    const base = toolName(endpoint);
    let name = base;
    let suffix = 2;
    while (usedNames.has(name)) {
      name = `${base}_${suffix}`;
      suffix += 1;
    }
    usedNames.add(name);
    const schema = buildInputSchema(endpoint.path);
    return {
      name,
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
        try {
          const options = toRequestOptions(parsed.data as Record<string, unknown>, endpoint.path);
          return textResult(await client.request(endpoint.method, endpoint.path, options));
        } catch (error) {
          return errorResult(error);
        }
      },
    };
  });
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(
  client: OrchidClient,
  endpoints: readonly EndpointSpec[] = SDK_ENDPOINTS
): McpServer {
  const tools = createMcpTools(client, endpoints);
  const byName = new Map(tools.map((tool) => [tool.name, tool]));
  return {
    name: MCP_SERVER_NAME,
    version: MCP_SERVER_VERSION,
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new OrchidClient(), SDK_ENDPOINTS);

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OrchidClient(), SDK_ENDPOINTS);

export type { ClientOptions };
