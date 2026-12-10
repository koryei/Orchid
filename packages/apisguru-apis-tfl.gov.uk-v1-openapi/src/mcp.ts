import { z } from "zod";
import {
  ApiError,
  SDK_ENDPOINTS,
  TflClient,
  parseQueryParam,
  type ClientOptions,
  type EndpointSpec,
  type PathValue,
  type QueryValue,
} from "./client";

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

/** Semantic MCP server exposing every operation of the TfL Unified API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-tfl.gov.uk-v1-openapi";
const SERVER_VERSION = "1.0.0";

const pathParamSchema = z.union([z.string().min(1), z.number(), z.array(z.string().min(1)).min(1)]);

function queryParamSchema(type: string): z.ZodTypeAny {
  if (type === "boolean") {
    return z.boolean();
  }
  if (type === "integer") {
    return z.number().int();
  }
  if (type === "number") {
    return z.number();
  }
  if (type === "array") {
    return z.union([z.string(), z.array(z.string())]);
  }
  return z.string();
}

interface SchemaParts {
  readonly schema: z.ZodTypeAny;
  readonly pathNames: readonly string[];
  readonly queryNames: readonly string[];
}

function buildSchema(endpoint: EndpointSpec): SchemaParts {
  const shape: Record<string, z.ZodTypeAny> = {};
  const pathNames: string[] = [];
  for (const name of endpoint.pathParams ?? []) {
    shape[name] = pathParamSchema;
    pathNames.push(name);
  }
  const queryNames: string[] = [];
  for (const entry of endpoint.query ?? []) {
    const param = parseQueryParam(entry);
    if (param.name in shape) {
      continue;
    }
    const base = queryParamSchema(param.type);
    shape[param.name] = param.required ? base : base.optional();
    queryNames.push(param.name);
  }
  if (Object.keys(shape).length === 0) {
    return { schema: z.object({}).strict(), pathNames, queryNames };
  }
  return { schema: z.object(shape).strict(), pathNames, queryNames };
}

function toolName(operationId: string): string {
  return operationId
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .replace(/[^a-zA-Z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .toLowerCase();
}

function describe(endpoint: EndpointSpec, parts: SchemaParts): string {
  const chunks = [
    `Calls ${endpoint.method} ${endpoint.path} on the Transport for London Unified API (operation ${endpoint.operationId}).`,
  ];
  if (parts.pathNames.length > 0) {
    chunks.push(`Path parameters: ${parts.pathNames.join(", ")}.`);
  }
  if (parts.queryNames.length > 0) {
    chunks.push(`Query parameters: ${parts.queryNames.join(", ")}.`);
  }
  chunks.push("Returns the decoded JSON response body of the operation.");
  return chunks.join(" ");
}

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data);
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  if (error instanceof z.ZodError) {
    const detail = error.issues
      .map((issue) => `${issue.path.join(".") || "input"}: ${issue.message}`)
      .join("; ");
    return { content: [{ type: "text", text: `Invalid input: ${detail}` }], isError: true };
  }
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
}

function toPathValue(value: unknown): PathValue {
  if (typeof value === "string" || typeof value === "number") {
    return value;
  }
  if (Array.isArray(value)) {
    return value.filter((item): item is string => typeof item === "string");
  }
  return String(value);
}

function toQueryValue(value: unknown): QueryValue {
  if (value === null || value === undefined) {
    return undefined;
  }
  if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
    return value;
  }
  if (Array.isArray(value)) {
    return value.map((item) => String(item));
  }
  return String(value);
}

function buildTool(client: TflClient, endpoint: EndpointSpec): McpTool {
  const parts = buildSchema(endpoint);
  const schema = parts.schema;
  return {
    name: toolName(endpoint.operationId),
    description: describe(endpoint, parts),
    method: endpoint.method,
    path: endpoint.path,
    operationId: endpoint.operationId,
    inputSchema: schema,
    handler: async (input: unknown): Promise<McpToolResult> => {
      const parsed = schema.safeParse(input);
      if (!parsed.success) {
        return errorResult(parsed.error);
      }
      const data: Record<string, unknown> = parsed.data;
      const path: Record<string, PathValue> = {};
      for (const name of parts.pathNames) {
        path[name] = toPathValue(data[name]);
      }
      const query: Record<string, QueryValue> = {};
      for (const name of parts.queryNames) {
        query[name] = toQueryValue(data[name]);
      }
      try {
        return textResult(await client.call(endpoint.operationId, { path, query }));
      } catch (error) {
        return errorResult(error);
      }
    },
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: TflClient): readonly McpTool[] {
  const seen = new Set<string>();
  const tools: McpTool[] = [];
  for (const endpoint of SDK_ENDPOINTS) {
    const tool = buildTool(client, endpoint);
    const name = seen.has(tool.name) ? `${tool.name}_${endpoint.method.toLowerCase()}` : tool.name;
    seen.add(name);
    tools.push(name === tool.name ? tool : { ...tool, name });
  }
  return tools;
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: TflClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new TflClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new TflClient());

export type { ClientOptions };
