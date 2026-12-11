import { z } from "zod";
import { ApiError, OrchidClient, type ClientOptions, type RequestOptions } from "./client";
import { ENDPOINT_TABLE, pathParams, type EndpointRow } from "./endpoints/index";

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

/** Semantic MCP server exposing every operation of the Gitea API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-gitea.io-1.20.0-dev-539-g5e389228f-openapi";
const SERVER_VERSION = "1.20.0";

const queryValue = z.union([z.string(), z.number(), z.boolean()]);
const querySchema = z.record(z.union([queryValue, z.array(queryValue)])).optional();

/** Build the strict input schema of one operation from its path template. */
export function buildInputSchema(path: string): z.ZodObject<z.ZodRawShape, "strict"> {
  const shape: z.ZodRawShape = {
    query: querySchema.describe("Query-string parameters, e.g. { page: 1, limit: 50 }"),
    body: z.unknown().optional().describe("JSON request body, when the operation accepts one"),
  };
  const params = pathParams(path);
  if (params.length > 0) {
    const pathShape: z.ZodRawShape = {};
    for (const name of params) {
      pathShape[name] = z
        .union([z.string().min(1), z.number()])
        .describe(`Path parameter {${name}}`);
    }
    shape.pathParams = z.object(pathShape).strict().describe("Values for the path placeholders");
  }
  return z.object(shape).strict();
}

function snakeCase(value: string): string {
  return value
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .replace(/([A-Z]+)([A-Z][a-z])/g, "$1_$2")
    .replace(/[^A-Za-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .toLowerCase();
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

type ParsedInput = {
  query?: Record<string, unknown> | undefined;
  body?: unknown;
  pathParams?: Record<string, string | number> | undefined;
};

function buildTool(client: OrchidClient, row: EndpointRow): McpTool {
  const [method, path, operationId] = row;
  const inputSchema = buildInputSchema(path);
  return {
    name: snakeCase(operationId),
    description: `${method} ${path} (${operationId}) of the Gitea API.`,
    method,
    path,
    operationId,
    inputSchema,
    handler: async (input: unknown): Promise<McpToolResult> => {
      const parsed = inputSchema.safeParse(input);
      if (!parsed.success) {
        return errorResult(new Error(`Invalid input: ${parsed.error.message}`));
      }
      const data = parsed.data as ParsedInput;
      const options: RequestOptions = {};
      if (data.pathParams !== undefined) {
        options.pathParams = data.pathParams;
      }
      if (data.query !== undefined) {
        options.query = data.query as RequestOptions["query"];
      }
      if (data.body !== undefined) {
        options.body = data.body;
      }
      try {
        return textResult(await client.send(method, path, options));
      } catch (error) {
        return errorResult(error);
      }
    },
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return ENDPOINT_TABLE.map((row) => buildTool(client, row));
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: OrchidClient): McpServer {
  const tools = createMcpTools(client);
  const byName = new Map(tools.map((tool) => [tool.name, tool] as const));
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
