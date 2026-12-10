import { z } from "zod";
import { ApiError, OrchidClient, SDK_ENDPOINTS, type ClientOptions, type EndpointSpec } from "./client";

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

/** Semantic MCP server exposing every operation of the SalesLoft Platform API v2. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-salesloft.com-v2-openapi";
const SERVER_VERSION = "0.0.1";

const BODY_METHODS = new Set(["POST", "PUT", "PATCH", "DELETE"]);

/** Path parameter names declared by a `/v2/.../{name}...` template. */
export function pathParams(template: string): string[] {
  return [...template.matchAll(/\{([^}]+)\}/g)].map((match) => match[1] ?? "").filter(Boolean);
}

function toolName(operation: EndpointSpec): string {
  const segments = operation.path
    .split("/")
    .filter(Boolean)
    .map((segment) => segment.replace(/\.json$/, "").replace(/[{}]/g, ""))
    .map((segment) => segment.replace(/[^A-Za-z0-9]+/g, "_").replace(/^_+|_+$/g, ""))
    .filter(Boolean);
  return `${operation.method.toLowerCase()}_${segments.join("_")}`;
}

function inputSchemaFor(operation: EndpointSpec): z.ZodTypeAny {
  const params = pathParams(operation.path);
  const shape: Record<string, z.ZodTypeAny> = {};
  if (params.length > 0) {
    const pathShape: Record<string, z.ZodTypeAny> = {};
    for (const name of params) {
      pathShape[name] = z
        .union([z.string().min(1), z.number()])
        .describe(`Path parameter \`${name}\` of ${operation.method} ${operation.path}`);
    }
    shape.path = z.object(pathShape).strict().describe("Path parameters substituted into the URL template");
  }
  shape.query = z
    .record(z.string(), z.union([z.string(), z.number(), z.boolean(), z.array(z.union([z.string(), z.number()]))]))
    .optional()
    .describe("Query-string parameters exactly as documented by the OpenAPI operation");
  if (BODY_METHODS.has(operation.method)) {
    shape.body = z
      .record(z.string(), z.unknown())
      .optional()
      .describe("Form-encoded request body fields documented by the OpenAPI operation");
  }
  return z.object(shape).strict();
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
  path?: Record<string, string | number>;
  query?: Record<string, string | number | boolean | readonly (string | number)[]>;
  body?: Record<string, unknown>;
}

async function run(
  schema: z.ZodTypeAny,
  input: unknown,
  execute: (parsed: ParsedInput) => Promise<unknown>
): Promise<McpToolResult> {
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return errorResult(parsed.error);
  }
  try {
    return textResult(await execute(parsed.data as ParsedInput));
  } catch (error) {
    return errorResult(error);
  }
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return SDK_ENDPOINTS.map((operation) => {
    const schema = inputSchemaFor(operation);
    return {
      name: toolName(operation),
      description: `SalesLoft operation \`${operation.operationId}\`: ${operation.method} ${operation.path}`,
      method: operation.method,
      path: operation.path,
      operationId: operation.operationId,
      inputSchema: schema,
      handler: (input: unknown) =>
        run(schema, input, (parsed) =>
          client.request(operation.method, operation.path, {
            path: parsed.path,
            query: parsed.query,
            body: parsed.body,
          })
        ),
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
