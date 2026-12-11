import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  pathParams,
  type ClientOptions,
  type EndpointSpec,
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

/** Input accepted by a generated tool: path params, query params and an optional body. */
export interface ToolInput {
  readonly path?: Record<string, string | number> | undefined;
  readonly query?: Record<string, string | number | boolean> | undefined;
  readonly body?: unknown;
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

const SERVER_NAME = "apisguru-apis-github.com-ghec.2022-11-28-1.1.4-openapi";
const SERVER_VERSION = "1.1.4";

const scalar = z.union([z.string(), z.number(), z.boolean()]);
const paramMap = z.record(z.string(), scalar);

/** Build the strict Zod schema for one operation from its path template. */
export function buildInputSchema(path: string): z.ZodType<ToolInput> {
  const shape: Record<string, z.ZodTypeAny> = {};
  const required: string[] = [];
  for (const name of pathParams(path)) {
    shape[name] = scalar;
    required.push(name);
  }
  const pathSchema = z.object(shape).strict();
  return z
    .object({
      path: (required.length > 0 ? pathSchema : pathSchema.optional()) as unknown as z.ZodType<
        Record<string, string | number> | undefined
      >,
      query: paramMap.optional(),
      body: z.unknown().optional(),
    })
    .strict() as unknown as z.ZodType<ToolInput>;
}

function toolName(endpoint: EndpointSpec): string {
  const base = endpoint.operationId.replace(/[^A-Za-z0-9]+/g, "_").replace(/^_+|_+$/g, "");
  return `${base}_${endpoint.method.toLowerCase()}`.toLowerCase();
}

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : data === undefined ? "{}" : JSON.stringify(data);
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

async function run(
  schema: z.ZodType<ToolInput>,
  client: OrchidClient,
  endpoint: EndpointSpec,
  input: unknown
): Promise<McpToolResult> {
  const parsed = schema.safeParse(input ?? {});
  if (!parsed.success) {
    return errorResult(new Error(parsed.error.issues.map((issue) => issue.message).join("; ")));
  }
  try {
    const result = await client.request<unknown>(
      endpoint.method,
      endpoint.path,
      { path: parsed.data.path, query: parsed.data.query, body: parsed.data.body },
      {}
    );
    return textResult(result);
  } catch (error) {
    return errorResult(error);
  }
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return SDK_ENDPOINTS.map((endpoint) => {
    const schema = buildInputSchema(endpoint.path);
    return {
      name: toolName(endpoint),
      description: `${endpoint.method} ${endpoint.path} (${endpoint.operationId}) on the GitHub Enterprise Cloud REST API.`,
      method: endpoint.method,
      path: endpoint.path,
      operationId: endpoint.operationId,
      inputSchema: schema,
      handler: (input: unknown): Promise<McpToolResult> => run(schema, client, endpoint, input),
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new OrchidClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OrchidClient());

export type { ClientOptions };
