import { z } from "zod";
import { ApiError, OrchidClient, SDK_ENDPOINTS, type RequestOptions } from "./client";
import { pathParameterNames, type PathParams } from "./types";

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

/** Semantic MCP server exposing every operation of the Just Eat UK API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-just-eat.co.uk-1.0.0-openapi";
const SERVER_VERSION = "1.0.0";

const pathParamsSchema = z.record(z.string().min(1)).describe("Values for the {placeholders} of the path");
const querySchema = z
  .record(z.union([z.string(), z.number(), z.boolean()]))
  .describe("Query-string parameters of the operation");
const headersSchema = z.record(z.string().min(1)).describe("Additional request headers");
const bodySchema = z.unknown().describe("JSON request body of the operation");

function textResult(data: unknown): McpToolResult {
  if (typeof data === "string") {
    return { content: [{ type: "text", text: data }] };
  }
  return { content: [{ type: "text", text: JSON.stringify(data) }] };
}

function errorResult(error: unknown): McpToolResult {
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
}

/** Build the strict Zod input schema of one endpoint from its path template. */
export function schemaForEndpoint(path: string): z.ZodObject<z.ZodRawShape> {
  const shape: z.ZodRawShape = {};
  const pathParams = pathParameterNames(path);
  if (pathParams.length > 0) {
    const required: z.ZodRawShape = {};
    for (const name of pathParams) {
      required[name] = z
        .union([z.string().min(1), z.number()])
        .describe(`Path parameter \`${name}\` of ${path}`);
    }
    shape.pathParams = z.object(required).strict().describe(`Required path parameters of ${path}`);
  } else {
    shape.pathParams = pathParamsSchema.optional();
  }
  shape.query = querySchema.optional();
  shape.body = bodySchema.optional();
  shape.headers = headersSchema.optional();
  return z.object(shape).strict();
}

interface ToolInput {
  pathParams?: Record<string, string | number> | undefined;
  query?: Record<string, string | number | boolean> | undefined;
  body?: unknown;
  headers?: Record<string, string> | undefined;
}

function toRequestOptions(input: ToolInput): RequestOptions {
  const options: RequestOptions = {};
  if (input.query !== undefined) options.query = input.query;
  if (input.body !== undefined) options.body = input.body;
  if (input.headers !== undefined) options.headers = input.headers;
  return options;
}

function toPathParams(input: ToolInput): PathParams {
  const params: PathParams = {};
  for (const [key, value] of Object.entries(input.pathParams ?? {})) {
    params[key] = value;
  }
  return params;
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return SDK_ENDPOINTS.map((endpoint) => {
    const inputSchema = schemaForEndpoint(endpoint.path);
    return {
      name: endpoint.operationId,
      description: `${endpoint.method} ${endpoint.path} on the Just Eat UK API`,
      method: endpoint.method,
      path: endpoint.path,
      operationId: endpoint.operationId,
      inputSchema,
      handler: async (input: unknown): Promise<McpToolResult> => {
        const parsed = inputSchema.safeParse(input ?? {});
        if (!parsed.success) {
          return errorResult(new Error(parsed.error.message));
        }
        try {
          return textResult(
            await client.request(
              endpoint.method,
              endpoint.path,
              toPathParams(parsed.data),
              toRequestOptions(parsed.data)
            )
          );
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
