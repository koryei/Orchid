import { z } from "zod";
import { ApiError, TraktClient, type ClientOptions } from "./client";
import { SDK_ENDPOINTS } from "./client";
import { pathParamNames } from "./endpoints";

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

/** Semantic MCP server exposing every operation of the Trakt API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-trakt.tv-1.0.0-openapi";
const SERVER_VERSION = "1.0.0";
const SAFE_SEGMENT = /^[A-Za-z0-9][A-Za-z0-9._:@+\-]*$/;

/** Path segment: an identifier, date, number, slug or enum value. */
const segment = (label: string): z.ZodType<string, z.ZodTypeDef, string | number> =>
  z
    .union([z.string(), z.number()])
    .transform((value) => String(value))
    .refine(
      (value) => value.length > 0 && value.length <= 255 && SAFE_SEGMENT.test(value),
      `${label} must be a plain identifier`
    )
    .describe(`Path parameter ${label}`);

/** Query string parameters accepted by every tool. */
const querySchema = z
  .record(z.union([z.string(), z.number(), z.boolean()]))
  .optional()
  .describe("Query string parameters (page, limit, extended, ...)");

/** JSON request body accepted by write operations. */
const bodySchema = z.unknown().optional().describe("JSON request body");

/** Build a strict Zod object schema from a path template. */
export function schemaForPath(path: string): z.ZodObject<z.ZodRawShape> {
  const shape: z.ZodRawShape = {};
  for (const name of pathParamNames(path)) {
    shape[name] = segment(name);
  }
  shape.query = querySchema;
  shape.body = bodySchema;
  return z.object(shape).strict();
}

/** Deterministic tool name for an operation: `get_movies_by_id`. */
export function toolNameFor(method: string, path: string): string {
  const cleaned = path
    .replace(/\{([^}]+)\}/g, "by_$1")
    .replace(/[^A-Za-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .toLowerCase();
  return `${method.toLowerCase()}_${cleaned}`;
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

async function run<Schema extends z.ZodTypeAny, Out>(
  schema: Schema,
  input: unknown,
  execute: (parsed: z.infer<Schema>) => Promise<Out>
): Promise<McpToolResult> {
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return errorResult(new Error(parsed.error.issues.map((issue) => issue.message).join("; ")));
  }
  try {
    return textResult(await execute(parsed.data));
  } catch (error) {
    return errorResult(error);
  }
}

interface RequestParts {
  pathParams: Record<string, string>;
  query: Record<string, string | number | boolean> | undefined;
  body: unknown;
}

function splitInput(input: unknown, paramNames: readonly string[]): RequestParts {
  const record = (input ?? {}) as Record<string, unknown>;
  const pathParams: Record<string, string> = {};
  for (const name of paramNames) {
    const value = record[name];
    if (value !== undefined && value !== null) {
      pathParams[name] = String(value);
    }
  }
  const query = record.query as Record<string, string | number | boolean> | undefined;
  return { pathParams, query, body: record.body };
}

/** Build one MCP tool for a single OpenAPI operation. */
function buildTool(
  client: TraktClient,
  endpoint: { method: string; path: string; operationId: string }
): McpTool {
  const schema = schemaForPath(endpoint.path);
  const paramNames = pathParamNames(endpoint.path);
  const method = endpoint.method.toUpperCase();
  const writes = method !== "GET" && method !== "HEAD";
  return {
    name: toolNameFor(method, endpoint.path),
    description: `${endpoint.operationId} (${method} ${endpoint.path}) on the Trakt API.`,
    method,
    path: endpoint.path,
    operationId: endpoint.operationId,
    inputSchema: schema,
    handler: (input: unknown) =>
      run(schema, input, async (parsed) => {
        const parts = splitInput(parsed, paramNames);
        const options: {
          path: Record<string, string>;
          query?: Record<string, string | number | boolean>;
          body?: unknown;
        } = { path: parts.pathParams };
        if (parts.query !== undefined) {
          options.query = parts.query;
        }
        if (writes && parts.body !== undefined) {
          options.body = parts.body;
        }
        return client.request(method, endpoint.path, options);
      }),
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: TraktClient): readonly McpTool[] {
  return SDK_ENDPOINTS.map((endpoint) => buildTool(client, endpoint));
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: TraktClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new TraktClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new TraktClient());

export type { ClientOptions };
