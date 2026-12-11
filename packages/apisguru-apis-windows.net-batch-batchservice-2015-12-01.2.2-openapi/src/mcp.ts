import { z } from "zod";
import { ApiError, OrchidClient, type ClientOptions } from "./client";
import { ALL_ENDPOINTS, type EndpointSpec } from "./endpoints";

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

/** Semantic MCP server exposing every operation of the Azure Batch API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-windows.net-batch-batchservice-2015-12-01.2.2-openapi";
const SERVER_VERSION = "0.0.1";

/** Path template placeholders, e.g. `/jobs/{jobId}` yields `["jobId"]`. */
export function pathParamNames(template: string): readonly string[] {
  const names: string[] = [];
  for (const match of template.matchAll(/\{([^}]+)\}/g)) {
    const name = match[1];
    if (name !== undefined && !names.includes(name)) {
      names.push(name);
    }
  }
  return names;
}

/** Build a strict Zod schema from the path parameters of one operation. */
export function buildInputSchema(endpoint: EndpointSpec): z.ZodObject<z.ZodRawShape> {
  const shape: z.ZodRawShape = {};
  for (const name of pathParamNames(endpoint.path)) {
    shape[name] = z.string().min(1).describe(`Path parameter ${name}`);
  }
  shape.params = z
    .record(z.string())
    .optional()
    .describe("Extra path parameter values overriding the named fields");
  shape.query = z
    .record(z.union([z.string(), z.number(), z.boolean()]))
    .optional()
    .describe("Query string parameters such as timeout, $filter or maxresults");
  shape.headers = z.record(z.string()).optional().describe("Extra request headers");
  shape.body = z.unknown().optional().describe("JSON request body, when the operation accepts one");
  return z.object(shape).strict();
}

function toolName(endpoint: EndpointSpec): string {
  const base = endpoint.operationId.replace(/[^A-Za-z0-9]+/g, "_").replace(/^_+|_+$/g, "");
  return base.length > 0 ? base.toLowerCase() : `${endpoint.method.toLowerCase()}_${endpoint.path}`;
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

interface ParsedInput {
  readonly params: Record<string, string>;
  readonly query?: Record<string, string | number | boolean>;
  readonly headers?: Record<string, string>;
  readonly body?: unknown;
}

function readParsed(parsed: Record<string, unknown>, names: readonly string[]): ParsedInput {
  const params: Record<string, string> = {};
  for (const name of names) {
    const value = parsed[name];
    if (typeof value === "string") {
      params[name] = value;
    }
  }
  const extra = parsed.params;
  if (extra && typeof extra === "object") {
    for (const [key, value] of Object.entries(extra as Record<string, unknown>)) {
      if (typeof value === "string") {
        params[key] = value;
      }
    }
  }
  const query = parsed.query as Record<string, string | number | boolean> | undefined;
  const headers = parsed.headers as Record<string, string> | undefined;
  return { params, query, headers, body: parsed.body };
}

/** Build one MCP tool per OpenAPI operation of the endpoint table. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return ALL_ENDPOINTS.map((endpoint: EndpointSpec) => {
    const schema = buildInputSchema(endpoint);
    const names = pathParamNames(endpoint.path);
    const tool: McpTool<z.ZodObject<z.ZodRawShape>> = {
      name: toolName(endpoint),
      description: `${endpoint.operationId}: ${endpoint.method} ${endpoint.path}`,
      method: endpoint.method,
      path: endpoint.path,
      operationId: endpoint.operationId,
      inputSchema: schema,
      handler: async (input: unknown): Promise<McpToolResult> => {
        const result = schema.safeParse(input ?? {});
        if (!result.success) {
          return errorResult(new Error(result.error.issues.map((issue) => issue.message).join("; ")));
        }
        const parsed = readParsed(result.data as Record<string, unknown>, names);
        try {
          const data = await client.callEndpoint(endpoint.method, endpoint.path, {
            params: parsed.params,
            query: parsed.query,
            headers: parsed.headers,
            body: parsed.body,
          });
          return textResult(data);
        } catch (error) {
          return errorResult(error);
        }
      },
    };
    return tool;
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
      tools.map((tool) => ({ name: tool.name, description: tool.description, inputSchema: tool.inputSchema })),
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
