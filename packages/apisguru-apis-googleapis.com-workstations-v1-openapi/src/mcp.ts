import { z } from "zod";
import {
  ApiError,
  WorkstationsClient,
  type ClientOptions,
  type JsonObject,
  type PathValue,
  type QueryValue,
} from "./client";
import { SDK_ENDPOINTS, type EndpointSpec, type ParamSpec } from "./endpoints";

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

/** Semantic MCP server exposing every operation of the Cloud Workstations API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-workstations-v1-openapi";
const SERVER_VERSION = "v1";
const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;

/** Path parameter: a Google resource name or plain identifier. */
const pathParam = z
  .string()
  .min(1)
  .max(1024)
  .refine((value) => !CONTROL_CHARS.test(value), "must not contain control characters")
  .refine(
    (value) => value.split("/").every((segment) => segment.length > 0 && segment !== "." && segment !== ".."),
    "must not contain traversal segments"
  )
  .describe("Path parameter value (resource names may contain / separators)");

/** Query parameter: scalar JSON value. */
const queryValue = z.union([z.string().max(4096), z.number(), z.boolean()]);

function scalarFor(param: ParamSpec): z.ZodTypeAny {
  const base =
    param.type === "integer" ? z.number().int() : param.type === "boolean" ? z.boolean() : z.string().max(4096);
  return param.required ? base : base.optional();
}

/** Build the strict input schema for one operation from its declared parameters. */
export function inputSchemaFor(endpoint: EndpointSpec): z.ZodObject<z.ZodRawShape> {
  const pathShape: z.ZodRawShape = {};
  const queryShape: z.ZodRawShape = {};
  for (const param of endpoint.params) {
    if (param.in === "path") {
      pathShape[param.name] = pathParam;
    } else {
      queryShape[param.name] = scalarFor(param);
    }
  }
  const shape: z.ZodRawShape = {
    path: z.object(pathShape).strict().describe("Path parameters by name"),
    query: z.object(queryShape).strict().optional().describe("Query parameters by name"),
    body: z.unknown().optional().describe("JSON request body"),
    signal: z.custom<AbortSignal>((value) => typeof value === "object" && value !== null).optional(),
  };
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

/**
 * Convert an operation id such as
 * `workstations.projects.locations.workstationConfigs.list` into
 * `projects_locations_workstation_configs_list`.
 */
export function toolNameFor(operationId: string): string {
  const parts = operationId.split(".").filter((part) => part.length > 0);
  const withoutService = parts[0] === "workstations" && parts.length > 1 ? parts.slice(1) : parts;
  return withoutService
    .join("_")
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .replace(/[^A-Za-z0-9]+/g, "_")
    .toLowerCase()
    .replace(/^_+|_+$/g, "");
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: WorkstationsClient): readonly McpTool[] {
  const used = new Map<string, number>();
  return SDK_ENDPOINTS.map((endpoint) => {
    const base = toolNameFor(endpoint.operationId);
    const seen = used.get(base) ?? 0;
    used.set(base, seen + 1);
    const name = seen === 0 ? base : `${base}_${seen + 1}`;
    const schema = inputSchemaFor(endpoint);
    return {
      name,
      description: `${endpoint.description} (${endpoint.method} ${endpoint.path})`,
      method: endpoint.method,
      path: endpoint.path,
      operationId: endpoint.operationId,
      inputSchema: schema,
      handler: async (input: unknown): Promise<McpToolResult> => {
        const parsed = schema.safeParse(input);
        if (!parsed.success) {
          return errorResult(parsed.error);
        }
        const data = parsed.data;
        try {
          const result = await client.call<JsonObject>(endpoint.operationId, {
            path: data.path as Record<string, PathValue>,
            query: data.query as Record<string, QueryValue> | undefined,
            body: data.body,
            signal: data.signal,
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
export function createMcpServer(client: WorkstationsClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new WorkstationsClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new WorkstationsClient());

export type { ClientOptions };
