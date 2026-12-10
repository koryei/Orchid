import { z } from "zod";
import {
  ApiError,
  TpuClient,
  type JsonObject,
  type PathValue,
  type QueryParamType,
  type QueryValue,
} from "./client";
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

/** Semantic MCP server exposing every operation of the Cloud TPU API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-tpu-v2alpha1-openapi";
const SERVER_VERSION = "v2alpha1";

/** Path parameter: a resource name such as `projects/p/locations/l/nodes/n`. */
const pathParam = z
  .string()
  .min(1)
  .max(512)
  .refine((value) => !/(^|\/)\.\.?(\/|$)/.test(value), "must not contain traversal segments")
  .refine((value) => !/[\u0000-\u001f\u007f]/.test(value), "must not contain control characters")
  .describe("Path parameter value");

const queryScalars: Record<QueryParamType, z.ZodTypeAny> = {
  string: z.string().max(4096),
  integer: z.union([z.number().int(), z.string().regex(/^-?\d+$/)]),
  boolean: z.union([z.boolean(), z.enum(["true", "false"])]),
};

const queryValue = z.union([z.string().max(4096), z.number(), z.boolean()]);

function queryShape(endpoint: EndpointSpec): Record<string, z.ZodTypeAny> {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const param of endpoint.queryParams) {
    shape[param.name] = (queryScalars[param.type] ?? queryValue).optional();
  }
  return shape;
}

function pathShape(endpoint: EndpointSpec): Record<string, z.ZodTypeAny> {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const param of endpoint.pathParams) {
    shape[param] = pathParam;
  }
  return shape;
}

/**
 * Strict input schema for one endpoint: required path parameters, the
 * documented query parameters (string-typed names stay open for arbitrary
 * values), an optional JSON body when the operation takes one, and an
 * optional abort signal.
 */
function inputSchemaFor(endpoint: EndpointSpec): z.ZodObject<z.ZodRawShape, "strict"> {
  const shape: Record<string, z.ZodTypeAny> = {
    path: z.object(pathShape(endpoint)).strict().describe("Path parameters by name"),
    query: z
      .object({ ...queryShape(endpoint), ...{ key: z.string().max(4096).optional() } })
      .strict()
      .optional()
      .describe("Query parameters by name"),
    signal: z.custom<AbortSignal>((value) => typeof value === "object" && value !== null).optional(),
  };
  if (endpoint.hasBody) {
    shape.body = z.unknown().optional().describe("JSON request body");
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

/** Convert an operation id such as `tpu.projects.locations.nodes.list` into `nodes_list`. */
export function toolNameFor(operationId: string): string {
  const parts = operationId.split(".").filter((part) => part.length > 0);
  const withoutService = parts[0] === "tpu" && parts.length > 1 ? parts.slice(1) : parts;
  const withoutProjects = withoutService[0] === "projects" ? withoutService.slice(1) : withoutService;
  return withoutProjects
    .join("_")
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .replace(/[^A-Za-z0-9]+/g, "_")
    .toLowerCase()
    .replace(/^_+|_+$/g, "");
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: TpuClient): readonly McpTool[] {
  const used = new Map<string, number>();
  return SDK_ENDPOINTS.map((endpoint) => {
    const base = toolNameFor(endpoint.operationId);
    const seen = used.get(base) ?? 0;
    used.set(base, seen + 1);
    const name = seen === 0 ? base : `${base}_${seen + 1}`;
    const schema = inputSchemaFor(endpoint);
    return {
      name,
      description: `${endpoint.summary} Calls ${endpoint.operationId} (${endpoint.method} ${endpoint.path}) on the Cloud TPU API.`,
      method: endpoint.method,
      path: endpoint.path,
      operationId: endpoint.operationId,
      inputSchema: schema,
      handler: async (input: unknown): Promise<McpToolResult> => {
        const parsed = schema.safeParse(input);
        if (!parsed.success) {
          return errorResult(parsed.error);
        }
        const data = parsed.data as {
          path?: Record<string, PathValue>;
          query?: Record<string, QueryValue>;
          body?: unknown;
          signal?: AbortSignal;
        };
        try {
          const response = await client.call<JsonObject>(endpoint.operationId, {
            path: data.path,
            query: data.query,
            body: data.body,
            signal: data.signal,
          });
          return textResult(response);
        } catch (error) {
          return errorResult(error);
        }
      },
    };
  });
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: TpuClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new TpuClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new TpuClient());
