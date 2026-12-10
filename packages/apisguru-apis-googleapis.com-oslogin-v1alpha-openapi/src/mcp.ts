import { z } from "zod";
import {
  ApiError,
  OsLoginClient,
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
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown) => Promise<McpToolResult>;
}

/** Listing entry returned by {@link McpServer.listTools}. */
export interface McpToolDescriptor {
  readonly name: string;
  readonly description: string;
  readonly inputSchema: z.ZodTypeAny;
}

/** Semantic MCP server exposing every operation of the Cloud OS Login API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly McpToolDescriptor[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-oslogin-v1alpha-openapi";
const SERVER_VERSION = "v1alpha";

/**
 * Path parameter schema: a resource identifier such as
 * `users/alice/sshPublicKeys/7d3f` made of safe segments only.
 */
const pathParam = z
  .string()
  .min(1)
  .max(512)
  .refine(
    (value) => !value.split("/").some((segment) => segment === "." || segment === ".."),
    "must not contain path traversal segments"
  )
  .refine((value) => !/[\r\n\u0000]/.test(value), "must not contain control characters")
  .describe("Path parameter value");

/** Query parameter: scalar JSON value or an array of scalars. */
const queryValue = z.union([
  z.string().max(4096),
  z.number(),
  z.boolean(),
  z.array(z.union([z.string().max(4096), z.number()])).max(128),
]);

/** Query parameter bag keyed by parameter name. */
const queryRecord = z.record(z.string(), queryValue);

/** Abort signal accepted by every tool so callers can cancel a request. */
const signalSchema = z
  .custom<AbortSignal>(
    (value) =>
      typeof value === "object" && value !== null && typeof (value as { aborted?: unknown }).aborted === "boolean",
    "must be an AbortSignal"
  )
  .optional();

/** Extract `{param}` names from a path template in declaration order. */
export function pathParamNames(path: string): readonly string[] {
  return [...path.matchAll(/\{([^}]+)\}/g)].map((match) => match[1] ?? "").filter((name) => name.length > 0);
}

/**
 * Build the strict input schema of one operation: required path parameters,
 * optional query parameters, optional JSON body and optional abort signal.
 * Unknown keys are rejected at every level.
 */
function buildInputSchema(endpoint: EndpointSpec): z.ZodTypeAny {
  const names = pathParamNames(endpoint.path);
  const pathShape: Record<string, z.ZodTypeAny> = {};
  for (const name of names) {
    pathShape[name] = pathParam;
  }
  const base = {
    query: queryRecord.optional().describe("Query parameters by name"),
    body: z.unknown().optional().describe("JSON request body"),
    signal: signalSchema,
  };
  if (names.length === 0) {
    return z.object({ path: z.object(pathShape).strict().optional(), ...base }).strict();
  }
  return z.object({ path: z.object(pathShape).strict(), ...base }).strict();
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

/** Convert `oslogin.users.sshPublicKeys.get` into `users_ssh_public_keys_get`. */
export function toolNameFor(operationId: string): string {
  const parts = operationId.split(".").filter((part) => part.length > 0);
  const withoutService = parts[0] === "oslogin" && parts.length > 1 ? parts.slice(1) : parts;
  return withoutService
    .join("_")
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .replace(/[^A-Za-z0-9]+/g, "_")
    .toLowerCase()
    .replace(/^_+|_+$/g, "");
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OsLoginClient): readonly McpTool[] {
  const used = new Map<string, number>();
  return SDK_ENDPOINTS.map((endpoint) => {
    const base = toolNameFor(endpoint.operationId);
    const seen = used.get(base) ?? 0;
    used.set(base, seen + 1);
    const name = seen === 0 ? base : `${base}_${seen + 1}`;
    const inputSchema = buildInputSchema(endpoint);
    return {
      name,
      description: `Call ${endpoint.operationId} (${endpoint.method} ${endpoint.path}) on the Cloud OS Login API.`,
      method: endpoint.method,
      path: endpoint.path,
      operationId: endpoint.operationId,
      inputSchema,
      handler: async (input: unknown): Promise<McpToolResult> => {
        const parsed = inputSchema.safeParse(input);
        if (!parsed.success) {
          return errorResult(parsed.error);
        }
        const data = parsed.data as {
          path?: Record<string, string>;
          query?: Record<string, QueryValue>;
          body?: unknown;
          signal?: AbortSignal;
        };
        try {
          const result = await client.call<JsonObject>(endpoint.operationId, {
            path: data.path as Record<string, PathValue> | undefined,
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
export function createMcpServer(client: OsLoginClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new OsLoginClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OsLoginClient());

export type { ClientOptions };
