import { z } from "zod";
import { ApiError, OrchidClient, type CallParams, type ClientOptions } from "./client";
import { ENDPOINTS, type EndpointSpec } from "./endpoints";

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

/** Semantic MCP server exposing every operation of the Rebilly API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-rebilly.com-2.1-openapi";
const SERVER_VERSION = "0.0.1";
const PATH_PARAM = /\{([^}]+)\}/g;

/** Names of the `{placeholder}` segments of a templated path. */
export function pathParamNames(template: string): string[] {
  const names: string[] = [];
  for (const match of template.matchAll(PATH_PARAM)) {
    const name = match[1];
    if (name && !names.includes(name)) {
      names.push(name);
    }
  }
  return names;
}

const pathValue = z.union([z.string().min(1), z.number()]);
const queryValue = z.union([z.string(), z.number(), z.boolean()]);

/** Strict Zod schema for one operation: path params, optional query and body. */
export function buildInputSchema(endpoint: EndpointSpec): z.ZodObject<z.ZodRawShape> {
  const shape: z.ZodRawShape = {};
  for (const name of pathParamNames(endpoint.path)) {
    shape[name] = pathValue.describe(`Path parameter \`${name}\``);
  }
  shape.query = z.record(z.string(), queryValue).optional().describe("Query-string parameters");
  shape.body = z.unknown().optional().describe("JSON request body");
  return z.object(shape).strict();
}

function describeEndpoint(endpoint: EndpointSpec): string {
  return `${endpoint.method} ${endpoint.path} (${endpoint.operationId})`;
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

/** Split a validated tool input into SDK call parameters. */
export function toCallParams(endpoint: EndpointSpec, input: Record<string, unknown>): CallParams {
  const path: Record<string, string | number> = {};
  for (const name of pathParamNames(endpoint.path)) {
    const value = input[name];
    if (typeof value === "string" || typeof value === "number") {
      path[name] = value;
    }
  }
  const query = input.query;
  const params: CallParams = { path };
  if (query && typeof query === "object") {
    params.query = query as Record<string, string | number | boolean>;
  }
  if (input.body !== undefined) {
    params.body = input.body;
  }
  return params;
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  const used = new Set<string>();
  return ENDPOINTS.map((endpoint) => {
    const base = endpoint.operationId
      .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
      .replace(/[^A-Za-z0-9]+/g, "_")
      .toLowerCase();
    let name = base;
    let suffix = 2;
    while (used.has(name)) {
      name = `${base}_${suffix}`;
      suffix += 1;
    }
    used.add(name);
    const inputSchema = buildInputSchema(endpoint);
    return {
      name,
      description: `Call ${describeEndpoint(endpoint)} on the Rebilly API.`,
      method: endpoint.method,
      path: endpoint.path,
      operationId: endpoint.operationId,
      inputSchema,
      handler: async (input: unknown): Promise<McpToolResult> => {
        const parsed = inputSchema.safeParse(input);
        if (!parsed.success) {
          return errorResult(new Error(parsed.error.issues.map((issue) => issue.message).join("; ")));
        }
        try {
          const data = await client.call(endpoint.operationId, toCallParams(endpoint, parsed.data));
          return textResult(data);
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
