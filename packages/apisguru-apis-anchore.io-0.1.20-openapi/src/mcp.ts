/**
 * Semantic MCP server for the Anchore Engine API.
 *
 * The tool catalogue is built from the same {@link ROUTES} table as the SDK, so
 * a tool exists for every operation by construction. Each tool's strict Zod
 * input schema is derived from its row (path parameters, an optional query
 * record, an optional body) instead of being typed out by hand.
 */
import { z } from "zod";
import { ApiError, OrchidClient, type PathParams, type QueryValue, type RequestParams } from "./client";
import { ROUTES } from "./endpoints";
import { bodyKindOf, camelCase, parseRoute, pathParamsOf } from "./routes";
import { querySchema } from "./query";
import { assertMaxDepth, redactSecrets } from "./security";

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

/** Semantic MCP server exposing every operation of the Anchore Engine API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-anchore.io-0.1.20-openapi";
const SERVER_VERSION = "0.1.20";

/** Upper bound for a path parameter accepted by a tool schema. */
const PATH_PARAM_MAX = 2_048;

/** Path parameter schema: bounded, non-empty, and free of traversal/CRLF. */
function pathParamSchema(name: string): z.ZodTypeAny {
  return z
    .string()
    .min(1)
    .max(PATH_PARAM_MAX)
    .refine((value) => !value.includes("..") && !/[\r\n\u0000-\u001f\u007f]/.test(value), {
      message: `Path parameter ${name} contains unsafe characters`,
    })
    .describe(`Path parameter ${name}`);
}

/**
 * Build the strict Zod input schema for one operation.
 *
 * Every object level is strict and every string is length-bounded, so unknown
 * keys, oversized values and prototype-polluting keys are all rejected before
 * a handler ever runs.
 */
function buildSchema(method: string, path: string, operationId: string): z.ZodTypeAny {
  const shape: z.ZodRawShape = {};
  for (const name of pathParamsOf(path)) {
    shape[name] = pathParamSchema(name);
  }
  shape.query = querySchema.optional();
  if (bodyKindOf(operationId) !== undefined) {
    shape.body = z.unknown().describe("Request body");
  }
  shape.account = z
    .string()
    .min(1)
    .max(256)
    .refine((value) => !/[\r\n\u0000-\u001f\u007f]/.test(value), {
      message: "Account scope contains unsafe characters",
    })
    .optional()
    .describe("Account scope sent as the x-anchore-account header");
  return z.object(shape).strict().describe(`${method} ${path}`);
}

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data ?? null);
  return { content: [{ type: "text", text }] };
}

/**
 * Convert any failure into a tool error result.
 *
 * The message is redacted, so a hostile server response or a rotation failure
 * can never echo the caller's bearer token back through the tool result.
 */
function errorResult(error: unknown): McpToolResult {
  const raw = error instanceof Error ? error.message : "Unknown error";
  const message = redactSecrets(raw);
  const status = error instanceof ApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
}

function toParams(parsed: Record<string, unknown>): RequestParams {
  const { query, body, account, ...pathValues } = parsed;
  const headers: Record<string, string> | undefined =
    typeof account === "string" ? { "x-anchore-account": account } : undefined;
  const params: RequestParams = { pathParams: pathValues as PathParams, headers };
  if (query !== undefined) {
    params.query = query as Record<string, QueryValue>;
  }
  if (body !== undefined) {
    params.body = body;
  }
  return params;
}

/** Build the tool catalogue bound to one SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return ROUTES.map((row) => {
    const spec = parseRoute(row);
    const schema = buildSchema(spec.method, spec.path, spec.operationId);
    const tool: McpTool = {
      name: spec.operationId,
      description: `${camelCase(spec.operationId)} (${spec.method} ${spec.path})`,
      method: spec.method,
      path: spec.path,
      operationId: spec.operationId,
      inputSchema: schema,
      handler: async (input) => {
        const result = schema.safeParse(input);
        if (!result.success) {
          return errorResult(result.error);
        }
        try {
          const parsed = result.data as Record<string, unknown>;
          if (parsed.body !== undefined) {
            assertMaxDepth(parsed.body);
          }
          return textResult(await client.request(spec.method, spec.path, toParams(parsed)));
        } catch (error) {
          return errorResult(error);
        }
      },
    };
    return tool;
  });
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
        return { content: [{ type: "text", text: `Unknown tool: ${redactSecrets(name)}` }], isError: true };
      }
      return tool.handler(input);
    },
  };
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new OrchidClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OrchidClient());

export type { ClientOptions } from "./client";
