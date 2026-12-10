import { z } from "zod";
import {
  ApiError,
  SDK_ENDPOINTS,
  VmmigrationClient,
  type ClientOptions,
  type JsonObject,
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

/** Semantic MCP server exposing every operation of the VM Migration API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-vmmigration-v1-openapi";
const SERVER_VERSION = "v1";

/**
 * Path parameter: a resource name such as `projects/p/locations/l/sources/s`.
 * Slashes are allowed, traversal segments and control characters are not.
 */
const pathParam = z
  .string()
  .min(1)
  .max(1024)
  .refine((value) => !/[\u0000-\u001f\u007f]/.test(value), "must not contain control characters")
  .refine(
    (value) => value.split("/").every((segment) => segment !== "" && segment !== "." && segment !== ".."),
    "must not contain empty, '.' or '..' segments"
  )
  .describe("Path parameter value (resource name)");

/** Query parameter: scalar JSON value. */
const queryValue = z.union([z.string().max(4096), z.number(), z.boolean()]);

/** Input schema shared by every tool: path params, query params and JSON body. */
const toolInput = z
  .object({
    path: z.record(z.string(), pathParam).optional().describe("Path parameters by name"),
    query: z.record(z.string(), queryValue).optional().describe("Query parameters by name"),
    body: z.unknown().optional().describe("JSON request body"),
  })
  .strict();

/** MCP input as narrowed by {@link toolInput}. */
type ToolInput = z.infer<typeof toolInput>;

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

/** Convert an operation id such as `a.b.c.get` into `c_get`. */
export function toolNameFor(operationId: string): string {
  const parts = operationId.split(".").filter((part) => part.length > 0);
  const withoutService = parts[0] === "vmmigration" && parts.length > 1 ? parts.slice(1) : parts;
  return withoutService
    .join("_")
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .replace(/[^A-Za-z0-9]+/g, "_")
    .toLowerCase()
    .replace(/^_+|_+$/g, "");
}

function pathParamNames(path: string): readonly string[] {
  return [...path.matchAll(/\{([^}]+)\}/g)].map((match) => match[1] ?? "");
}

function missingPathParams(input: ToolInput, path: string): readonly string[] {
  const provided = input.path ?? {};
  return pathParamNames(path).filter((name) => provided[name] === undefined);
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: VmmigrationClient): readonly McpTool[] {
  const used = new Map<string, number>();
  return SDK_ENDPOINTS.map((endpoint) => {
    const base = toolNameFor(endpoint.operationId);
    const seen = used.get(base) ?? 0;
    used.set(base, seen + 1);
    const name = seen === 0 ? base : `${base}_${seen + 1}`;
    const required = pathParamNames(endpoint.path);
    return {
      name,
      description: `Call ${endpoint.operationId} (${endpoint.method} ${endpoint.path}) on the VM Migration API. Required path parameters: ${
        required.length > 0 ? required.join(", ") : "none"
      }.`,
      method: endpoint.method,
      path: endpoint.path,
      operationId: endpoint.operationId,
      inputSchema: toolInput,
      handler: async (input: unknown): Promise<McpToolResult> => {
        const parsed = toolInput.safeParse(input);
        if (!parsed.success) {
          return errorResult(parsed.error);
        }
        const missing = missingPathParams(parsed.data, endpoint.path);
        if (missing.length > 0) {
          return errorResult(new Error(`Missing required path parameter: ${missing.join(", ")}`));
        }
        try {
          const data = await client.call<JsonObject>(endpoint.operationId, {
            path: parsed.data.path as Record<string, PathValue> | undefined,
            query: parsed.data.query as Record<string, QueryValue> | undefined,
            body: parsed.data.body,
          });
          return textResult(data);
        } catch (error) {
          return errorResult(error);
        }
      },
    };
  });
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: VmmigrationClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new VmmigrationClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new VmmigrationClient());

export type { ClientOptions };
