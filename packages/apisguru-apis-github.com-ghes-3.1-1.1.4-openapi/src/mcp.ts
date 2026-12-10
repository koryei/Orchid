import { z } from "zod";
import { ApiError, OrchidClient, type ClientOptions, type EndpointSpec, type QueryValue } from "./client";
import { ENDPOINT_ROWS } from "./endpoints";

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

/** Tool description as returned by `listTools`. */
export interface McpToolDescriptor {
  readonly name: string;
  readonly description: string;
  readonly inputSchema: z.ZodTypeAny;
}

/** Semantic MCP server exposing every operation of the GitHub REST API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly McpToolDescriptor[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

/** Inputs decoded from a tool call before dispatch. */
interface SplitInput {
  readonly pathParams: Record<string, string | number | boolean>;
  readonly query: Record<string, QueryValue>;
  readonly body: unknown;
  readonly headers: Record<string, string>;
}

const SERVER_NAME = "apisguru-apis-github.com-ghes-3.1-1.1.4-openapi";
const SERVER_VERSION = "1.1.4";
const RESERVED_KEYS: ReadonlySet<string> = new Set<string>(["query", "body", "headers"]);

const scalarSchema = z.union([z.string(), z.number(), z.boolean()]);
const queryValueSchema = z.union([z.string(), z.number(), z.boolean(), z.array(z.string())]);

/** Tool name derived from an operationId (`repos/get` becomes `repos_get`). */
export function toolName(operationId: string): string {
  return operationId.replace(/[^A-Za-z0-9]+/g, "_").replace(/^_+|_+$/g, "");
}

/** Path parameter names of a path template, in order of appearance. */
export function pathParameterNames(template: string): readonly string[] {
  return [...template.matchAll(/\{([^}]+)\}/g)].map((match) => match[1] ?? "").filter(Boolean);
}

/** Strict Zod schema covering the path, query, body and header inputs of one operation. */
export function buildInputSchema(endpoint: EndpointSpec): z.ZodObject<z.ZodRawShape> {
  const shape: z.ZodRawShape = {};
  for (const name of pathParameterNames(endpoint.path)) {
    shape[name] = scalarSchema.describe(`Path parameter "${name}" of ${endpoint.path}`);
  }
  shape.query = z
    .record(queryValueSchema)
    .optional()
    .describe("Query-string parameters forwarded verbatim");
  shape.body = z.unknown().optional().describe("JSON request body for write operations");
  shape.headers = z.record(z.string()).optional().describe("Extra request headers for this call");
  return z.object(shape).strict();
}

function textResult(data: unknown): McpToolResult {
  const text = data === undefined ? "null" : typeof data === "string" ? data : JSON.stringify(data);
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

function splitInput(schema: z.ZodObject<z.ZodRawShape>, input: unknown): SplitInput {
  const parsed = schema.parse(input);
  const pathParams: Record<string, string | number | boolean> = {};
  for (const [key, value] of Object.entries(parsed)) {
    if (RESERVED_KEYS.has(key)) {
      continue;
    }
    if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
      pathParams[key] = value;
    }
  }
  const query = (parsed.query as Record<string, QueryValue> | undefined) ?? {};
  const headers = (parsed.headers as Record<string, string> | undefined) ?? {};
  return { pathParams, query, body: parsed.body, headers };
}

/** Build one MCP tool per OpenAPI operation, bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return ENDPOINT_ROWS.map((endpoint) => {
    const inputSchema = buildInputSchema(endpoint);
    return {
      name: toolName(endpoint.operationId),
      description: `${endpoint.method} ${endpoint.path} (${endpoint.operationId})`,
      method: endpoint.method,
      path: endpoint.path,
      operationId: endpoint.operationId,
      inputSchema,
      handler: async (input: unknown): Promise<McpToolResult> => {
        let parts: SplitInput;
        try {
          parts = splitInput(inputSchema, input);
        } catch (error) {
          return errorResult(error);
        }
        try {
          const result = await client.request(endpoint.method, endpoint.path, {
            pathParams: parts.pathParams,
            query: parts.query,
            body: parts.body,
            headers: parts.headers,
          });
          return textResult(result);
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
