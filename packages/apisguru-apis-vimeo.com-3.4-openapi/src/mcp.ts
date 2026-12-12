/**
 * Semantic MCP (Model Context Protocol) server surface for the Vimeo API v3.4.
 *
 * Every operation of the OpenAPI document is exposed as a tool with a strict
 * Zod `inputSchema` and an executable `handler` wired to {@link VimeoClient}.
 * All untrusted tool arguments are bounded and sanitised before use.
 */
import { z } from "zod";
import { SDK_ENDPOINTS, VimeoClient } from "./client";
import { assertSafeJson, assertSafeKey, assertSafePathSegment, isSafeKey, sanitizeQuery } from "./security";
import type { PathParams, Query } from "./types";

/** A single MCP tool exposing one Vimeo API operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (args: unknown, client: VimeoClient) => Promise<unknown>;
}

const TEMPLATE_VAR = /\{([^}]+)\}/g;

const pathParamValue = z.union([z.string().min(1).max(256), z.number(), z.boolean()]);

const queryValue = z.union([z.string().max(2048), z.number(), z.boolean()]);

const querySchema = z.record(z.string().min(1).max(128), queryValue).optional();

const bodySchema = z.unknown().optional();

/** Extracts the `{name}` template variables from an OpenAPI path. */
export function pathTemplateParams(pathTemplate: string): string[] {
  const names: string[] = [];
  for (const match of pathTemplate.matchAll(TEMPLATE_VAR)) {
    const name = match[1];
    if (name && !names.includes(name)) {
      names.push(name);
    }
  }
  return names;
}

/**
 * Rejects prototype-polluting keys in raw tool arguments before Zod copies
 * them, because copying `__proto__` through object assignment would mutate the
 * parsed object's prototype instead of creating an own property.
 */
function assertSafeInput(args: unknown): void {
  if (args === null || typeof args !== "object" || Array.isArray(args)) return;
  for (const [key, value] of Object.entries(args as Record<string, unknown>)) {
    assertSafeKey(key);
    if (key === "query" && value !== null && typeof value === "object" && !Array.isArray(value)) {
      for (const queryKey of Object.keys(value as Record<string, unknown>)) {
        assertSafeKey(queryKey);
      }
    }
  }
}

function toPrimitive(value: unknown): string | number | boolean | undefined {
  if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
    return value;
  }
  return undefined;
}

function collectPathParams(names: readonly string[], parsed: Record<string, unknown>): PathParams {
  const params: PathParams = {};
  for (const name of names) {
    const value = toPrimitive(parsed[name]);
    if (value !== undefined) {
      assertSafePathSegment(String(value));
      params[name] = value;
    }
  }
  return params;
}

function collectQuery(raw: unknown): Query | undefined {
  return sanitizeQuery(raw);
}

/**
 * Builds a strongly typed tool for one operation: the schema enforces the
 * template variables as required inputs and allows optional query/body data,
 * while the handler forwards the validated values to the SDK client.
 */
function defineTool(operation: { method: string; path: string; operationId: string }, name: string): McpTool {
  const paramNames = pathTemplateParams(operation.path);
  const shape: Record<string, z.ZodTypeAny> = { query: querySchema, body: bodySchema };
  for (const paramName of paramNames) {
    shape[paramName] = pathParamValue;
  }
  const inputSchema = z.object(shape).strict();
  return {
    name,
    description: `${operation.method} ${operation.path} - Vimeo operation ${operation.operationId}.`,
    method: operation.method,
    path: operation.path,
    inputSchema,
    handler: async (args: unknown, client: VimeoClient): Promise<unknown> => {
      assertSafeInput(args);
      const parsed = inputSchema.parse(args) as Record<string, unknown>;
      if (parsed.body !== undefined) assertSafeJson(parsed.body);
      return client.request<unknown>(operation.method, operation.path, {
        pathParams: collectPathParams(paramNames, parsed),
        query: collectQuery(parsed.query),
        body: parsed.body,
      });
    },
  };
}

function uniqueNames(): string[] {
  const used = new Map<string, number>();
  return SDK_ENDPOINTS.map((operation) => {
    const count = used.get(operation.operationId) ?? 0;
    used.set(operation.operationId, count + 1);
    return count === 0 ? operation.operationId : `${operation.operationId}_${count + 1}`;
  });
}

const toolNames = uniqueNames();

/** Every tool exposed by the MCP server, one per OpenAPI `(METHOD, path)` pair. */
export const MCP_TOOLS: readonly McpTool[] = SDK_ENDPOINTS.map((operation, index) =>
  defineTool(operation, toolNames[index] ?? operation.operationId)
);

/** Convenience map of tool name to tool definition. */
export const MCP_TOOLS_BY_NAME: ReadonlyMap<string, McpTool> = new Map(MCP_TOOLS.map((tool) => [tool.name, tool]));

/**
 * Invokes an MCP tool by name with untrusted arguments.
 * Throws when the tool is unknown or the arguments fail schema validation.
 */
export async function callMcpTool(name: string, args: unknown, client: VimeoClient): Promise<unknown> {
  if (!isSafeKey(name)) throw new Error("Unknown MCP tool name rejected");
  const tool = MCP_TOOLS_BY_NAME.get(name);
  if (!tool) {
    throw new Error(`Unknown MCP tool: ${name.slice(0, 64)}`);
  }
  return tool.handler(args, client);
}
