import { z } from "zod";
import {
  ApiError,
  VmMigrationClient,
  type ClientOptions,
  type JsonObject,
  type PathValue,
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

/** A tool descriptor as advertised over the MCP `tools/list` method. */
export interface McpToolDescriptor {
  readonly name: string;
  readonly description: string;
  readonly inputSchema: z.ZodTypeAny;
}

/** Semantic MCP server exposing every operation of the VM Migration API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly McpToolDescriptor[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-vmmigration-v1alpha1-openapi";
const SERVER_VERSION = "v1alpha1";

/**
 * Path parameter: a Google resource name or identifier.
 *
 * Resource names legitimately contain `/` (`projects/p/locations/l/sources/s`),
 * so slashes are allowed, but traversal segments, backslashes, encoded
 * separators and control characters are rejected.
 */
const pathParam = z
  .string()
  .min(1)
  .max(1024)
  .regex(/^[A-Za-z0-9][A-Za-z0-9._:/-]*$/, "must be a resource name or plain identifier")
  .refine(
    (value) =>
      !value.includes("..") && !value.includes("\\") && !/%2e|%2f|%5c/i.test(value),
    "must not contain traversal or encoded separators"
  )
  .describe("Path parameter value (resource name or identifier)");

/** Query parameter: scalar JSON value. */
const queryValue = z.union([z.string().max(4096), z.number(), z.boolean()]);

/** Cancellation signal accepted by every tool. */
const signalSchema = z
  .custom<AbortSignal>(
    (value) =>
      typeof value === "object" &&
      value !== null &&
      typeof (value as { aborted?: unknown }).aborted === "boolean"
  )
  .describe("Optional AbortSignal for cancellation");

/**
 * Build the strict input schema of one operation: every path parameter of the
 * template is required, query parameters and the JSON body are optional.
 */
function inputSchemaFor(endpoint: EndpointSpec): z.ZodTypeAny {
  const pathShape: Record<string, z.ZodTypeAny> = {};
  for (const name of endpoint.pathParams) {
    pathShape[name] = pathParam;
  }
  return z
    .object({
      path: z.object(pathShape).strict().describe("Path parameters by name"),
      query: z.record(z.string(), queryValue).optional().describe("Query parameters by name"),
      body: z.unknown().optional().describe("JSON request body"),
      signal: signalSchema.optional(),
    })
    .strict();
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

/** Convert an operation id such as `vmmigration.projects.locations.groups.list` into `groups_list`. */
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

/** Short human summary of an operation used as the tool description. */
function describe(endpoint: EndpointSpec): string {
  const params =
    endpoint.pathParams.length > 0
      ? ` Path parameter(s): ${endpoint.pathParams.join(", ")}.`
      : " No path parameters.";
  const body = endpoint.requestBody ? ` Request body: ${endpoint.requestBody}.` : " No request body.";
  return `Call ${endpoint.operationId} (${endpoint.method} ${endpoint.path}) on the VM Migration API.${params}${body}`;
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: VmMigrationClient): readonly McpTool[] {
  const used = new Map<string, number>();
  return SDK_ENDPOINTS.map((endpoint) => {
    const base = toolNameFor(endpoint.operationId);
    const seen = used.get(base) ?? 0;
    used.set(base, seen + 1);
    const name = seen === 0 ? base : `${base}_${seen + 1}`;
    const inputSchema = inputSchemaFor(endpoint);
    return {
      name,
      description: describe(endpoint),
      method: endpoint.method,
      path: endpoint.path,
      operationId: endpoint.operationId,
      inputSchema,
      handler: async (input: unknown): Promise<McpToolResult> => {
        const parsed = inputSchema.safeParse(input);
        if (!parsed.success) {
          return errorResult(
            new Error(
              `Invalid input for ${name}: ${parsed.error.issues
                .map((issue) => `${issue.path.join(".") || "(root)"}: ${issue.message}`)
                .join("; ")}`
            )
          );
        }
        const data = parsed.data as {
          path?: Record<string, PathValue>;
          query?: Record<string, QueryValue>;
          body?: unknown;
          signal?: AbortSignal;
        };
        try {
          const result = await client.call<JsonObject>(endpoint.operationId, {
            path: data.path,
            query: data.query,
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
export function createMcpServer(client: VmMigrationClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new VmMigrationClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new VmMigrationClient());

export type { ClientOptions };
