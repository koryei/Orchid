/**
 * Generic MCP tool plumbing for a route-table-driven SDK: the strict Zod input
 * schema of one operation is derived from its row (path parameters, an optional
 * query record, an optional body) instead of being typed out by hand.
 */
import { z } from "zod";
import { ApiError, type PathParams, type QueryValue, type RequestParams } from "./types";
import type { RequestDispatcher } from "./transport";
import { bodyKindOf, pathParamsOf } from "./routes";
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

/** Semantic MCP server exposing every operation of an API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

/** Upper bound for a path parameter accepted by a tool schema. */
const PATH_PARAM_MAX = 2_048;

/** Path parameter schema: bounded, non-empty, and free of traversal/CRLF. */
export function pathParamSchema(name: string): z.ZodTypeAny {
  return z
    .string()
    .min(1)
    .max(PATH_PARAM_MAX)
    .refine((value) => !value.includes("..") && !/[\r\n\u0000-\u001f\u007f]/.test(value), {
      message: `Path parameter ${name} contains unsafe characters`,
    })
    .describe(`Path parameter ${name}`);
}

/** Account scope header schema, shared by every tool of the catalogue. */
export function accountScopeSchema(): z.ZodTypeAny {
  return z
    .string()
    .min(1)
    .max(256)
    .refine((value) => !/[\r\n\u0000-\u001f\u007f]/.test(value), {
      message: "Account scope contains unsafe characters",
    })
    .optional()
    .describe("Account scope sent as the x-anchore-account header");
}

/**
 * Build the strict Zod input schema for one operation. Every object level is
 * strict and every string is length-bounded, so unknown keys, oversized values
 * and prototype-polluting keys are rejected before a handler ever runs.
 */
export function buildOperationSchema(
  method: string,
  path: string,
  operationId: string,
  querySchema: z.ZodTypeAny
): z.ZodTypeAny {
  const shape: z.ZodRawShape = {};
  for (const name of pathParamsOf(path)) {
    shape[name] = pathParamSchema(name);
  }
  shape.query = querySchema.optional();
  if (bodyKindOf(operationId) !== undefined) {
    shape.body = z.unknown().describe("Request body");
  }
  shape.account = accountScopeSchema();
  return z.object(shape).strict().describe(`${method} ${path}`);
}

/** Wrap a value as a text tool result. */
export function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data ?? null);
  return { content: [{ type: "text", text }] };
}

/**
 * Convert any failure into a tool error result. The message is redacted, so a
 * hostile server response can never echo the caller's bearer token back.
 */
export function errorResult(error: unknown): McpToolResult {
  const raw = error instanceof Error ? error.message : "Unknown error";
  const message = redactSecrets(raw);
  const status = error instanceof ApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
}

/** Split parsed tool input into path params, query, body and account header. */
export function toRequestParams(parsed: Record<string, unknown>): RequestParams {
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

/** Build one tool around a client, its row and its derived schema. */
export function makeTool(
  client: RequestDispatcher,
  spec: { method: string; path: string; operationId: string },
  name: string,
  schema: z.ZodTypeAny
): McpTool {
  return {
    name,
    description: `${name} (${spec.method} ${spec.path})`,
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
        return textResult(await client.request(spec.method, spec.path, toRequestParams(parsed)));
      } catch (error) {
        return errorResult(error);
      }
    },
  };
}

/** Build a semantic MCP server over a tool catalogue. */
export function makeServer(name: string, version: string, tools: readonly McpTool[]): McpServer {
  return {
    name,
    version,
    tools,
    listTools: () =>
      tools.map((tool) => ({ name: tool.name, description: tool.description, inputSchema: tool.inputSchema })),
    callTool: async (toolName, input) => {
      const tool = tools.find((entry) => entry.name === toolName);
      if (!tool) {
        return { content: [{ type: "text", text: `Unknown tool: ${redactSecrets(toolName)}` }], isError: true };
      }
      return tool.handler(input);
    },
  };
}
