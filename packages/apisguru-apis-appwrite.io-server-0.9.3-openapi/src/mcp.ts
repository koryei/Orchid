/**
 * Semantic MCP (Model Context Protocol) server surface for the Appwrite API.
 *
 * One tool is generated per OpenAPI `(METHOD, path)` pair. Each tool carries a
 * strict Zod `inputSchema` derived from the path template placeholders plus an
 * executable `handler` wired to {@link AppwriteClient}.
 */
import { z } from "zod";
import { AppwriteClient } from "./client";
import { ROWS } from "./endpoints";

/** A single MCP tool exposing one Appwrite operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (args: unknown, client: AppwriteClient) => Promise<unknown>;
}

/** Extracts the `{placeholder}` names of a path template, in order. */
export function pathParamNames(pathTemplate: string): readonly string[] {
  return [...pathTemplate.matchAll(/\{([^}]+)\}/g)].map((match) => match[1] ?? "");
}

/** Accepts a flat value, an array of values, or neither for one query key. */
const queryValue = z.union([z.string(), z.number(), z.boolean(), z.array(z.union([z.string(), z.number(), z.boolean()]))]);

/** Query string parameters, repeated arrays are sent as repeated keys. */
const querySchema = z.record(z.string(), queryValue).optional();

/** JSON body or multipart payload for operations that accept one. */
const bodySchema = z.union([z.record(z.string(), z.unknown()), z.string(), z.instanceof(FormData)]).optional();

/**
 * Builds the strict input schema of one tool: one required string per path
 * placeholder, plus optional `query`, `body` and `headers` bags.
 */
export function buildInputSchema(pathTemplate: string): z.ZodObject<z.ZodRawShape> {
  const shape: z.ZodRawShape = {};
  for (const name of pathParamNames(pathTemplate)) {
    shape[name] = z.string().min(1).max(256).describe(`Path parameter ${name}`);
  }
  shape.query = querySchema;
  shape.body = bodySchema;
  shape.headers = z.record(z.string(), z.string()).optional();
  return z.object(shape).strict();
}

/** Turns an `operationId` into a snake_case MCP tool name. */
export function toolName(operationId: string): string {
  return operationId
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .replace(/([A-Z]+)([A-Z][a-z])/g, "$1_$2")
    .toLowerCase();
}

/** Human readable description of one operation. */
export function describeOperation(method: string, pathTemplate: string, operationId: string): string {
  return `${method} ${pathTemplate} - Appwrite operation ${operationId}.`;
}

interface ToolArgs {
  query?: Readonly<Record<string, string | number | boolean | readonly (string | number | boolean)[]>>;
  body?: unknown;
  headers?: Readonly<Record<string, string>>;
  [key: string]: unknown;
}

function buildTool(method: string, pathTemplate: string, operationId: string): McpTool {
  const names = pathParamNames(pathTemplate);
  const inputSchema = buildInputSchema(pathTemplate);
  return {
    name: toolName(operationId),
    description: describeOperation(method, pathTemplate, operationId),
    method,
    path: pathTemplate,
    inputSchema,
    handler: (args: unknown, client: AppwriteClient): Promise<unknown> => {
      const input = inputSchema.parse(args) as ToolArgs;
      const params: Record<string, string> = {};
      for (const name of names) {
        params[name] = String(input[name]);
      }
      return client.call(method, pathTemplate, {
        params,
        query: input.query,
        body: input.body,
        headers: input.headers,
      });
    },
  };
}

/** Every tool exposed by the MCP server, one per OpenAPI `(METHOD, path)` pair. */
export const MCP_TOOLS: readonly McpTool[] = ROWS.map(([method, path, operationId]) =>
  buildTool(method, path, operationId)
);

/** Convenience map of tool name to tool definition. */
export const MCP_TOOLS_BY_NAME: ReadonlyMap<string, McpTool> = new Map(MCP_TOOLS.map((tool) => [tool.name, tool]));

/**
 * Invokes an MCP tool by name with untrusted arguments.
 * Throws when the tool is unknown or the arguments fail schema validation.
 */
export async function callMcpTool(name: string, args: unknown, client: AppwriteClient): Promise<unknown> {
  const tool = MCP_TOOLS_BY_NAME.get(name);
  if (!tool) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(args, client);
}
