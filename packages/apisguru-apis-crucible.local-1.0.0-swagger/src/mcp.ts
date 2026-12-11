import { z } from "zod";
import { OrchidClient, type CallParams, type ClientOptions } from "./client";
import { SDK_ENDPOINTS, type EndpointSpec } from "./endpoints";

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

/** Semantic MCP server exposing every operation of the Crucible REST API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-crucible.local-1.0.0-swagger";
const SERVER_VERSION = "1.0.0";

/** Shape validated for every tool: path params, query params and an optional body. */
export interface ToolInput {
  path?: Record<string, string | number>;
  query?: Record<string, string | number | boolean>;
  body?: unknown;
}

function toSnakeCase(value: string): string {
  return value
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .replace(/([A-Z]+)([A-Z][a-z])/g, "$1_$2")
    .toLowerCase();
}

function buildSchema(endpoint: EndpointSpec): z.ZodType<ToolInput> {
  const pathShape: Record<string, z.ZodTypeAny> = {};
  for (const name of endpoint.pathParams) {
    pathShape[name] = z
      .union([z.string().min(1), z.number().int()])
      .describe(`Path parameter "${name}" of ${endpoint.path}`);
  }
  const queryShape: Record<string, z.ZodTypeAny> = {};
  for (const name of endpoint.queryParams) {
    queryShape[name] = z
      .union([z.string(), z.number(), z.boolean()])
      .optional()
      .describe(`Query parameter "${name}" of ${endpoint.path}`);
  }

  const shape: Record<string, z.ZodTypeAny> = {};
  if (endpoint.pathParams.length > 0) {
    shape.path = z.object(pathShape).strict();
  }
  if (endpoint.queryParams.length > 0) {
    shape.query = z.object(queryShape).strict();
  }
  if (endpoint.method !== "GET" && endpoint.method !== "DELETE") {
    shape.body = z.unknown().optional();
  }
  return z.object(shape).strict() as z.ZodType<ToolInput>;
}

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data);
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  const message = error instanceof Error ? error.message : "Unknown error";
  return { content: [{ type: "text", text: message }], isError: true };
}

function describe(endpoint: EndpointSpec): string {
  const parts = [
    `Call ${endpoint.method} ${endpoint.path} (Crucible operation "${endpoint.operationId}").`,
  ];
  if (endpoint.pathParams.length > 0) {
    parts.push(`Required path parameters: ${endpoint.pathParams.join(", ")}.`);
  }
  if (endpoint.queryParams.length > 0) {
    parts.push(`Optional query parameters: ${endpoint.queryParams.join(", ")}.`);
  }
  return parts.join(" ");
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return SDK_ENDPOINTS.map((endpoint) => {
    const schema = buildSchema(endpoint);
    return {
      name: toSnakeCase(endpoint.operationId),
      description: describe(endpoint),
      method: endpoint.method,
      path: endpoint.path,
      operationId: endpoint.operationId,
      inputSchema: schema,
      handler: async (input: unknown): Promise<McpToolResult> => {
        const parsed = schema.safeParse(input ?? {});
        if (!parsed.success) {
          return errorResult(new Error(parsed.error.issues.map((issue) => issue.message).join("; ")));
        }
        const params: CallParams = {
          path: parsed.data.path,
          query: parsed.data.query,
          body: parsed.data.body,
        };
        try {
          return textResult(await client.callEndpoint(endpoint.method, endpoint.path, params));
        } catch (error) {
          return errorResult(error);
        }
      },
    } satisfies McpTool;
  });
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

/** Build an MCP server with custom client options. */
export function createServer(options: ClientOptions = {}): McpServer {
  return createMcpServer(new OrchidClient(options));
}

export type { ClientOptions };
