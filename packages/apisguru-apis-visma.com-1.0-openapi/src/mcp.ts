import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  type ClientOptions,
  type EndpointSpec,
  type JsonValue,
  type RequestOptions,
} from "./client";

/** Recursive JSON value accepted by the MCP tool input schemas. */
export type JsonInput = string | number | boolean | null | JsonInput[] | { [key: string]: JsonInput };

const jsonValueSchema: z.ZodType<JsonInput> = z.lazy(() =>
  z.union([z.string(), z.number(), z.boolean(), z.null(), z.array(jsonValueSchema), z.record(jsonValueSchema)])
);

const scalarSchema = z.union([z.string(), z.number(), z.boolean()]);

const querySchema = z
  .record(z.union([scalarSchema, z.array(scalarSchema)]))
  .describe("Query-string parameters; arrays are repeated for every item");

const headersSchema = z.record(z.string()).describe("Extra request headers for this call");

const bodySchema = jsonValueSchema.describe("JSON request body");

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

/** Semantic MCP server exposing every operation of the Severa Public REST API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-visma.com-1.0-openapi";
const SERVER_VERSION = "1.0";

/** Path template parameter names, in order of appearance. */
export function pathParamNames(path: string): readonly string[] {
  const names: string[] = [];
  for (const match of path.matchAll(/\{([^}]+)\}/g)) {
    const name = match[1];
    if (name !== undefined && !names.includes(name)) {
      names.push(name);
    }
  }
  return names;
}

/** Convert an OpenAPI `operationId` into a snake_case MCP tool name. */
export function toolName(operationId: string): string {
  return operationId
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .replace(/[^A-Za-z0-9]+/g, "_")
    .toLowerCase()
    .replace(/^_+|_+$/g, "");
}

function buildSchema(path: string): z.ZodObject<z.ZodRawShape, "strict"> {
  const names = pathParamNames(path);
  const shape: z.ZodRawShape = {};
  if (names.length > 0) {
    const pathShape: z.ZodRawShape = {};
    for (const name of names) {
      pathShape[name] = z.string().min(1).describe(`Path parameter ${name}`);
    }
    shape.pathParams = z.object(pathShape).strict();
  }
  shape.query = querySchema.optional();
  shape.body = bodySchema.optional();
  shape.headers = headersSchema.optional();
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

function toRequestOptions(parsed: JsonInput | Record<string, JsonInput>): RequestOptions {
  if (parsed === null || typeof parsed !== "object" || Array.isArray(parsed)) {
    return {};
  }
  const options: RequestOptions = {};
  const source = parsed as Record<string, JsonInput>;
  const pathParams = source.pathParams;
  if (pathParams !== null && typeof pathParams === "object" && !Array.isArray(pathParams)) {
    const entries: Record<string, string> = {};
    for (const [key, value] of Object.entries(pathParams)) {
      entries[key] = String(value);
    }
    options.pathParams = entries;
  }
  const query = source.query;
  if (query !== null && typeof query === "object" && !Array.isArray(query)) {
    const entries: Record<string, string | number | boolean> = {};
    for (const [key, value] of Object.entries(query)) {
      if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
        entries[key] = value;
      }
    }
    options.query = entries;
  }
  const body = source.body;
  if (body !== undefined) {
    options.body = body as JsonValue;
  }
  const headers = source.headers;
  if (headers !== null && typeof headers === "object" && !Array.isArray(headers)) {
    const entries: Record<string, string> = {};
    for (const [key, value] of Object.entries(headers)) {
      entries[key] = String(value);
    }
    options.headers = entries;
  }
  return options;
}

function createTool(client: OrchidClient, endpoint: EndpointSpec): McpTool {
  const schema = buildSchema(endpoint.path);
  return {
    name: toolName(endpoint.operationId),
    description: `Severa ${endpoint.method} ${endpoint.path} (${endpoint.operationId})`,
    method: endpoint.method,
    path: endpoint.path,
    operationId: endpoint.operationId,
    inputSchema: schema,
    handler: async (input: unknown): Promise<McpToolResult> => {
      const parsed = schema.safeParse(input);
      if (!parsed.success) {
        return errorResult(parsed.error);
      }
      try {
        const data = await client.request(endpoint.method, endpoint.path, toRequestOptions(parsed.data));
        return textResult(data);
      } catch (error) {
        return errorResult(error);
      }
    },
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client (100% of OpenAPI operations). */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return SDK_ENDPOINTS.map((endpoint) => createTool(client, endpoint));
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
