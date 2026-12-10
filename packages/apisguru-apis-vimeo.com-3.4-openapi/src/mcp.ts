/**
 * Semantic MCP (Model Context Protocol) server surface for the Vimeo API v3.4.
 *
 * Every operation of the OpenAPI document is exposed as a tool with a strict
 * Zod `inputSchema` and an executable `handler` wired to {@link VimeoClient}.
 */
import { z } from "zod";
import { SDK_ENDPOINTS, VimeoClient } from "./client";
import type { PathParams, Query, QueryValue } from "./types";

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

const queryValue = z.union([z.string(), z.number(), z.boolean()]);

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
      params[name] = value;
    }
  }
  return params;
}

function collectQuery(raw: unknown): Query | undefined {
  if (raw === null || typeof raw !== "object" || Array.isArray(raw)) {
    return undefined;
  }
  const query: Query = {};
  let seen = false;
  for (const [key, value] of Object.entries(raw as Record<string, unknown>)) {
    const primitive = toPrimitive(value);
    if (primitive !== undefined) {
      query[key] = primitive as QueryValue;
      seen = true;
    }
  }
  return seen ? query : undefined;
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
      const parsed = inputSchema.parse(args) as Record<string, unknown>;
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
  const tool = MCP_TOOLS_BY_NAME.get(name);
  if (!tool) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(args, client);
}
