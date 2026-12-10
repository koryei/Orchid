import { z } from "zod";
import { ApiError, OrchidClient, type ClientOptions, type QueryInput, type RequestOptions } from "./client";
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

/** A semantic MCP tool bound to exactly one OpenAPI operation. */
export interface McpTool<Schema extends z.ZodTypeAny = z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: Schema;
  readonly handler: (input: unknown) => Promise<McpToolResult>;
}

/** Semantic MCP server exposing every operation of the REST API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-github.com-ghes-2.18-1.1.4-openapi";
const SERVER_VERSION = "1.1.4";
const PATH_PARAM = /\{([^}]+)\}/g;

const queryValueSchema = z.union([z.string(), z.number(), z.boolean(), z.null()]);
const querySchema = z
  .record(z.union([queryValueSchema, z.array(queryValueSchema)]))
  .describe("Query-string parameters; arrays repeat the key");

/** Extract the ordered `{name}` placeholders of an OpenAPI path template. */
export function pathParamNames(path: string): readonly string[] {
  const names: string[] = [];
  for (const match of path.matchAll(PATH_PARAM)) {
    const name = match[1];
    if (name && !names.includes(name)) {
      names.push(name);
    }
  }
  return names;
}

/** Build a strict Zod object schema for an endpoint: path params + query/body/headers. */
export function endpointInputSchema(path: string): z.ZodObject<z.ZodRawShape, "strict"> {
  const shape: z.ZodRawShape = {};
  for (const name of pathParamNames(path)) {
    shape[name] = z
      .union([z.string().min(1), z.number()])
      .describe(`Path parameter \`${name}\` substituted into the URL template`);
  }
  shape.query = querySchema.optional();
  shape.body = z.unknown().optional();
  shape.headers = z.record(z.string()).optional().describe("Per-call HTTP headers");
  shape.accept = z.string().min(1).optional().describe("Per-call Accept media type (preview)");
  return z.object(shape).strict();
}

/** Normalize an operationId (or method+path fallback) into a stable tool name. */
export function toolName(method: string, path: string, operationId: string): string {
  const base = operationId.replace(/[^A-Za-z0-9]+/g, "_").replace(/^_+|_+$/g, "");
  if (base.length > 0) {
    return base.toLowerCase();
  }
  return `${method.toLowerCase()}_${path.replace(/[^A-Za-z0-9]+/g, "_").replace(/^_+|_+$/g, "")}`.toLowerCase();
}

/** Short human description of an endpoint operation. */
function describeEndpoint(endpoint: EndpointSpec): string {
  return `\`${endpoint.method} ${endpoint.path}\` (operationId: ${endpoint.operationId})`;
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
  readonly pathParams: Record<string, string | number>;
  readonly query: QueryInput | undefined;
  readonly body: unknown;
  readonly headers: Record<string, string> | undefined;
  readonly accept: string | undefined;
}

function toRequestOptions(parsed: Record<string, unknown>, path: string): RequestOptions {
  const pathParams: Record<string, string | number> = {};
  const names = pathParamNames(path);
  const known = new Set<string>([...names, "query", "body", "headers", "accept"]);
  for (const name of names) {
    const value = parsed[name];
    if (typeof value === "string" || typeof value === "number") {
      pathParams[name] = value;
    }
  }
  for (const key of Object.keys(parsed)) {
    if (!known.has(key)) {
      throw new Error(`Unexpected input key: ${key}`);
    }
  }
  const query = parsed.query as QueryInput | undefined;
  const headers = parsed.headers as Record<string, string> | undefined;
  const accept = parsed.accept as string | undefined;
  return { pathParams, query, body: parsed.body, headers, accept };
}

function makeHandler(
  client: OrchidClient,
  endpoint: EndpointSpec,
  schema: z.ZodTypeAny
): (input: unknown) => Promise<McpToolResult> {
  return async (input: unknown): Promise<McpToolResult> => {
    const parsed = schema.safeParse(input);
    if (!parsed.success) {
      return errorResult(new Error(parsed.error.issues.map((issue) => issue.message).join("; ")));
    }
    const record = parsed.data as Record<string, unknown>;
    try {
      const result = await client.request(endpoint.method, endpoint.path, toRequestOptions(record, endpoint.path));
      return textResult(result);
    } catch (error) {
      return errorResult(error);
    }
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client: one tool per endpoint. */
export function createMcpTools(client: OrchidClient, endpoints: readonly EndpointSpec[] = SDK_ENDPOINTS): readonly McpTool[] {
  const seen = new Set<string>();
  const tools: McpTool[] = [];
  for (const endpoint of endpoints) {
    const schema = endpointInputSchema(endpoint.path);
    let name = toolName(endpoint.method, endpoint.path, endpoint.operationId);
    if (seen.has(name)) {
      let suffix = 2;
      while (seen.has(`${name}_${suffix}`)) {
        suffix += 1;
      }
      name = `${name}_${suffix}`;
    }
    seen.add(name);
    tools.push({
      name,
      description: describeEndpoint(endpoint),
      method: endpoint.method,
      path: endpoint.path,
      operationId: endpoint.operationId,
      inputSchema: schema,
      handler: makeHandler(client, endpoint, schema),
    });
  }
  return tools;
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
      tools.map((tool) => ({ name: tool.name, description: tool.description, inputSchema: tool.inputSchema })),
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
