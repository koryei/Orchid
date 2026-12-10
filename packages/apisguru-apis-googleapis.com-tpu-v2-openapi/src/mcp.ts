import { z } from "zod";
import { ApiError, TpuClient, type ClientOptions, type JsonObject, type PathValue, type QueryValue } from "./client";
import { SDK_ENDPOINTS } from "./endpoints";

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

const SERVER_NAME = "apisguru-apis-googleapis.com-tpu-v2-openapi";
const SERVER_VERSION = "v2";

/**
 * Path parameter: a Google resource name. Slash-separated segments of plain
 * identifiers are allowed (`projects/demo/locations/us-central1`), while
 * traversal segments and control characters are rejected.
 */
const pathParam = z
  .string()
  .min(1)
  .max(512)
  .regex(
    /^[A-Za-z0-9._~+-]+(\/[A-Za-z0-9._~+-]+)*$/,
    "must be a resource name of plain identifiers"
  )
  .refine((value) => !value.split("/").some((segment) => segment === "." || segment === ".."), {
    message: "must not contain traversal segments",
  })
  .describe("Path parameter value");

/** Query parameter: scalar JSON value. */
const queryValue = z.union([z.string().max(4096), z.number(), z.boolean()]);

/** Caller cancellation signal accepted by every tool. */
const signalSchema = z
  .custom<AbortSignal>((value) => typeof value === "object" && value !== null)
  .optional();

function pathParamNames(path: string): readonly string[] {
  const names: string[] = [];
  for (const match of path.matchAll(/\{([^}]+)\}/g)) {
    const name = match[1];
    if (name !== undefined && !names.includes(name)) {
      names.push(name);
    }
  }
  return names;
}

/** Strict input schema for one endpoint: known path params, query record, JSON body. */
function inputSchemaFor(path: string): z.ZodTypeAny {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const name of pathParamNames(path)) {
    shape[name] = pathParam;
  }
  const pathSchema = z.object(shape).strict();
  return z
    .object({
      path: pathSchema.optional().describe("Path parameters by name"),
      query: z.record(z.string(), queryValue).optional().describe("Query parameters by name"),
      body: z.unknown().optional().describe("JSON request body"),
      signal: signalSchema,
    })
    .strict();
}

interface ParsedToolInput {
  path?: Record<string, PathValue>;
  query?: Record<string, QueryValue>;
  body?: unknown;
  signal?: AbortSignal;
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
  const withoutLocations = withoutProjects[0] === "locations" ? withoutProjects.slice(1) : withoutProjects;
  return withoutLocations
    .join("_")
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .replace(/[^A-Za-z0-9]+/g, "_")
    .toLowerCase()
    .replace(/^_+|_+$/g, "");
}

function uniqueName(base: string, used: Map<string, number>): string {
  const seen = used.get(base) ?? 0;
  used.set(base, seen + 1);
  return seen === 0 ? base : `${base}_${seen + 1}`;
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: TpuClient): readonly McpTool[] {
  const used = new Map<string, number>();
  return SDK_ENDPOINTS.map((endpoint) => {
    const inputSchema = inputSchemaFor(endpoint.path);
    return {
      name: uniqueName(toolNameFor(endpoint.operationId), used),
      description: `Call ${endpoint.operationId} (${endpoint.method} ${endpoint.path}) on the Cloud TPU API.`,
      method: endpoint.method,
      path: endpoint.path,
      operationId: endpoint.operationId,
      inputSchema,
      handler: async (input: unknown): Promise<McpToolResult> => {
        const parsed = inputSchema.safeParse(input);
        if (!parsed.success) {
          return errorResult(parsed.error);
        }
        const data = parsed.data as ParsedToolInput;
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

export type { ClientOptions };
