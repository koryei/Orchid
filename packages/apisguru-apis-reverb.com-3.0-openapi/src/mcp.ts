import { z } from "zod";
import { ApiError, OrchidClient, SDK_ENDPOINTS, type ClientOptions, type EndpointSpec } from "./client";
import type { Params, Query } from "./query";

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

/** Semantic MCP server exposing every operation of the Reverb API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-reverb.com-3.0-openapi";
const SERVER_VERSION = "3.0.0";

/** A query-string value accepted by the semantic tools. */
const queryValueSchema = z.union([
  z.string(),
  z.number(),
  z.boolean(),
  z.array(z.string()),
  z.array(z.number()),
]);

/** Parsed input of a generated tool. */
interface ToolInput {
  path?: Params;
  query?: Query;
  body?: unknown;
}

/** Path placeholders of a `/template/{like}/{this}` path. */
export function pathPlaceholders(template: string): string[] {
  const names: string[] = [];
  for (const match of template.matchAll(/\{([^}]+)\}/g)) {
    const name = match[1];
    if (name) names.push(name);
  }
  return names;
}

/**
 * Build the strict input schema of one endpoint tool.
 *
 * The schema only allows `path` (exactly the placeholders of the template),
 * `query` (typed query-string values) and, for mutating methods, `body`.
 */
export function buildInputSchema(endpoint: EndpointSpec): z.ZodObject<z.ZodRawShape> {
  const shape: z.ZodRawShape = {};
  const placeholders = pathPlaceholders(endpoint.path);
  if (placeholders.length > 0) {
    const pathShape: z.ZodRawShape = {};
    for (const name of placeholders) {
      pathShape[name] = z.union([z.string().min(1), z.number()]).describe(`Path parameter ${name}`);
    }
    shape.path = z
      .object(pathShape)
      .strict()
      .describe("Values for the path placeholders of this operation");
  }
  shape.query = z
    .record(z.string(), queryValueSchema)
    .optional()
    .describe("Query-string parameters accepted by this operation");
  if (endpoint.method !== "GET") {
    shape.body = z.unknown().optional().describe("JSON request body");
  }
  return z.object(shape).strict();
}

/** Convert an `operationId` such as `getShopsSlug` into `get_shops_slug`. */
export function camelToSnake(value: string): string {
  return value
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .replace(/([A-Z]+)([A-Z][a-z])/g, "$1_$2")
    .toLowerCase();
}

function humanize(operationId: string): string {
  const words = operationId
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/([A-Z]+)([A-Z][a-z])/g, "$1 $2")
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean);
  const [first, ...rest] = words;
  const head = first ? first.charAt(0).toUpperCase() + first.slice(1) : operationId;
  return [head, ...rest].join(" ");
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
  let parsed: z.infer<Schema>;
  try {
    parsed = schema.parse(input);
  } catch (error) {
    return errorResult(error);
  }
  try {
    return textResult(await execute(parsed));
  } catch (error) {
    return errorResult(error);
  }
}

function makeTool(client: OrchidClient, endpoint: EndpointSpec): McpTool {
  const schema = buildInputSchema(endpoint);
  return {
    name: camelToSnake(endpoint.operationId),
    description: `${humanize(endpoint.operationId)}: ${endpoint.method} ${endpoint.path} on the Reverb API.`,
    method: endpoint.method,
    path: endpoint.path,
    operationId: endpoint.operationId,
    inputSchema: schema,
    handler: (input) =>
      run(schema, input, async (parsed: ToolInput): Promise<unknown> =>
        client.request(endpoint.method, endpoint.path, {
          path: parsed.path,
          query: parsed.query,
          body: parsed.body,
        })
      ),
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return SDK_ENDPOINTS.map((endpoint) => makeTool(client, endpoint));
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
