/**
 * Semantic MCP (Model Context Protocol) server surface for the Otoroshi
 * Admin API (1.5.0-dev).
 *
 * Every operation of the OpenAPI document becomes a tool with a strict Zod
 * `inputSchema` and an executable `handler` wired to {@link OtoroshiClient}.
 * Tools are generated from {@link SDK_ENDPOINTS}: names, descriptions and
 * schemas are all derived from the row, and each schema's `pathParams`
 * object is built from the `{placeholders}` of that row's path, so the
 * schemas are real without being typed out by hand.
 *
 * Tool arguments are untrusted: each handler runs the payload guard from
 * `./client` (prototype pollution, cycles, deep nesting) before the strict
 * Zod schema is applied.
 */
import { z } from "zod";
import {
  OtoroshiClient,
  SDK_ENDPOINTS,
  assertSafePayload,
  pathParamNames,
  type RequestOptions,
  type SdkEndpoint,
} from "./client";

/** A single MCP tool exposing one admin API operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (args: unknown, client: OtoroshiClient) => Promise<unknown>;
}

const queryValue = z.union([z.string(), z.number(), z.boolean()]);

const querySchema = z
  .record(z.string(), queryValue)
  .describe("Query string parameters, as documented by the OpenAPI parameters");

const bodySchema = z
  .unknown()
  .describe("JSON request body, as documented by the OpenAPI requestBody schema");

/** Builds the strict input schema of one endpoint from its path template. */
function buildSchema(endpoint: SdkEndpoint): z.ZodTypeAny {
  const names = pathParamNames(endpoint.path);
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const name of names) {
    shape[name] = z.string().min(1).max(1024).describe(`Path parameter "${name}"`);
  }
  const pathParams =
    names.length > 0
      ? z.object(shape).strict().describe("Values substituted into the path template (URL-encoded)")
      : z.object({}).strict().optional().describe("This endpoint has no path parameters");
  return z
    .object({
      pathParams,
      query: querySchema.optional(),
      body: bodySchema.optional(),
    })
    .strict();
}

/** `findAllGlobalAuthModules` becomes `find_all_global_auth_modules`. */
function toolName(operationId: string): string {
  return operationId
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .replace(/([A-Z]+)([A-Z][a-z])/g, "$1_$2")
    .toLowerCase();
}

/** Human readable description derived from the row. */
function describe(endpoint: SdkEndpoint): string {
  const words = endpoint.operationId
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/([A-Z]+)([A-Z][a-z])/g, "$1 $2")
    .toLowerCase();
  const label = words.charAt(0).toUpperCase() + words.slice(1);
  return `${label} (${endpoint.method} ${endpoint.path})`;
}

/** Extracts the payload forwarded to the SDK client from validated input. */
function toRequestOptions(input: Record<string, unknown>): RequestOptions {
  const options: RequestOptions = {};
  const pathParams = input.pathParams;
  if (pathParams !== undefined && pathParams !== null && typeof pathParams === "object") {
    const record: Record<string, string> = {};
    for (const [key, value] of Object.entries(pathParams)) {
      record[key] = String(value);
    }
    options.pathParams = record;
  }
  const query = input.query;
  if (query !== undefined && query !== null && typeof query === "object") {
    const record: Record<string, string | number | boolean> = {};
    for (const [key, value] of Object.entries(query)) {
      if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
        record[key] = value;
      }
    }
    options.query = record;
  }
  if (input.body !== undefined) {
    options.body = input.body;
  }
  return options;
}

/** Every tool exposed by the MCP server, one per OpenAPI `(METHOD, path)` pair. */
export const MCP_TOOLS: readonly McpTool[] = SDK_ENDPOINTS.map((endpoint) => {
  const inputSchema = buildSchema(endpoint);
  return {
    name: toolName(endpoint.operationId),
    description: describe(endpoint),
    method: endpoint.method,
    path: endpoint.path,
    inputSchema,
    handler: (args: unknown, client: OtoroshiClient): Promise<unknown> => {
      assertSafePayload(args);
      const parsed = inputSchema.parse(args ?? {}) as Record<string, unknown>;
      return client.request(endpoint.method, endpoint.path, toRequestOptions(parsed));
    },
  };
});

/** Convenience map of tool name to tool definition. */
export const MCP_TOOLS_BY_NAME: ReadonlyMap<string, McpTool> = new Map(MCP_TOOLS.map((tool) => [tool.name, tool]));

/**
 * Invokes an MCP tool by name with untrusted arguments.
 * Throws when the tool is unknown or the arguments fail schema validation.
 */
export async function callMcpTool(name: string, args: unknown, client: OtoroshiClient): Promise<unknown> {
  const tool = MCP_TOOLS_BY_NAME.get(name);
  if (!tool) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(args, client);
}

/** Creates a client suitable for the MCP handlers. */
export function createMcpClient(options: ConstructorParameters<typeof OtoroshiClient>[0] = {}): OtoroshiClient {
  return new OtoroshiClient(options);
}
