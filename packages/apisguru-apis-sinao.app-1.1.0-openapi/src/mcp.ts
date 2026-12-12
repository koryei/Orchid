/**
 * Semantic MCP server for the Sinao API.
 *
 * Every OpenAPI operation becomes one MCP tool: its Zod input schema is
 * generated from the path template of the endpoint table row, and its handler
 * dispatches through the generic SDK request function.
 */
import { z } from "zod";
import {
  ApiError,
  SDK_ENDPOINTS,
  SinaoClient,
  type CallArgs,
  type ClientOptions,
  type EndpointSpec,
  type QueryParams,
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

/** Semantic MCP server exposing every operation of the Sinao API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-sinao.app-1.1.0-openapi";
const SERVER_VERSION = "1.1.0";

/** Path parameter names of an OpenAPI path template, in declaration order. */
export function pathParamNames(path: string): string[] {
  const names: string[] = [];
  for (const match of path.matchAll(/\{([^}]+)\}/g)) {
    const name = match[1];
    if (name !== undefined && !names.includes(name)) {
      names.push(name);
    }
  }
  return names;
}

const queryValueSchema = z.union([z.string(), z.number(), z.boolean(), z.null()]);

/** Zod schema for the query string: arbitrary parameter names, scalar values. */
const querySchema = z
  .record(z.string(), z.union([queryValueSchema, z.array(queryValueSchema)]))
  .optional();

/** Build the strict input schema of one endpoint from its path template. */
export function buildInputSchema(path: string): z.ZodObject<z.ZodRawShape> {
  const shape: z.ZodRawShape = {};
  for (const name of pathParamNames(path)) {
    shape[name] = z.union([z.string().min(1), z.number()]).describe(`Path parameter ${name}`);
  }
  shape.query = querySchema.describe("Query string parameters of the operation");
  shape.body = z.unknown().describe("JSON request body of the operation");
  return z.object(shape).strict();
}

/** Stable MCP tool name for one endpoint. */
export function toolNameFor(spec: EndpointSpec): string {
  const slug = spec.path
    .replace(/\{([^}]+)\}/g, "by-$1")
    .replace(/[^a-zA-Z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .toLowerCase();
  return `${spec.method.toLowerCase()}_${slug}`;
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

function toPathParams(
  parsed: Record<string, unknown>,
  names: readonly string[]
): Record<string, string> {
  const out: Record<string, string> = {};
  for (const name of names) {
    out[name] = String(parsed[name]);
  }
  return out;
}

function toQuery(parsed: Record<string, unknown>): QueryParams {
  const raw = parsed.query;
  if (raw === undefined || raw === null || typeof raw !== "object") {
    return {};
  }
  const out: Record<string, string | number | boolean | null | undefined> = {};
  for (const [key, value] of Object.entries(raw as Record<string, unknown>)) {
    if (Array.isArray(value)) {
      out[key] = value.map((item) => String(item)).join(",");
    } else if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
      out[key] = value;
    } else if (value === null) {
      out[key] = null;
    }
  }
  return out;
}

/** Build the MCP tool for one endpoint, bound to a specific SDK client. */
export function createMcpTool(client: SinaoClient, spec: EndpointSpec): McpTool {
  const schema = buildInputSchema(spec.path);
  const names = pathParamNames(spec.path);
  return {
    name: toolNameFor(spec),
    description: `${spec.method} ${spec.path} (${spec.operationId})`,
    method: spec.method,
    path: spec.path,
    operationId: spec.operationId,
    inputSchema: schema,
    handler: async (input) => {
      const parsed = schema.safeParse(input);
      if (!parsed.success) {
        return errorResult(new Error(parsed.error.issues.map((issue) => issue.message).join("; ")));
      }
      const values = parsed.data as Record<string, unknown>;
      const args: CallArgs = {
        pathParams: toPathParams(values, names),
        query: toQuery(values),
        body: values.body,
      };
      try {
        return textResult(await client.call(spec.method, spec.path, args));
      } catch (error) {
        return errorResult(error);
      }
    },
  };
}

/** Build the MCP tool catalogue for every OpenAPI operation. */
export function createMcpTools(client: SinaoClient): McpTool[] {
  return SDK_ENDPOINTS.map((spec) => createMcpTool(client, spec));
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: SinaoClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new SinaoClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new SinaoClient());

export type { ClientOptions };
