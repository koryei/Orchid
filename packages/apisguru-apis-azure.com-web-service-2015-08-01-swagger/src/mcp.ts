/**
 * Semantic MCP server for the Azure WebSite Management API.
 *
 * Every OpenAPI operation is exposed as one tool whose Zod `inputSchema` is
 * derived from the row's path template, so 100% endpoint parity holds without
 * hand-written schemas.
 */
import { z } from "zod";
import { ENDPOINT_TABLE, pathParams, toolName } from "./endpoints/index";
import type { EndpointRow } from "./endpoints/index";
import { createClient } from "./client";
import type { ClientOptions, QueryValue } from "./client";

/** One semantic MCP tool. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodType<Record<string, unknown>>;
  readonly handler: (args: Record<string, unknown>) => Promise<unknown>;
}

const QUERY_SCHEMA = z.record(z.string(), z.union([z.string(), z.number(), z.boolean()])).optional();
const BODY_SCHEMA = z.unknown().optional();

/** Build the strict input schema of a row from its path parameters. */
export function schemaFor(row: EndpointRow): z.ZodType<Record<string, unknown>> {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const name of pathParams(row[1])) {
    shape[name] = z.string().min(1).describe(`Path parameter ${name}`);
  }
  shape.query = QUERY_SCHEMA.describe("Additional query-string parameters");
  if (row[0] === "POST" || row[0] === "PUT" || row[0] === "PATCH") {
    shape.body = BODY_SCHEMA.describe("JSON request body");
  }
  return z.object(shape).strict() as unknown as z.ZodType<Record<string, unknown>>;
}

function splitArgs(args: Record<string, unknown>, params: readonly string[]): {
  pathParams: Record<string, string>;
  query: Record<string, QueryValue>;
  body: unknown;
} {
  const pathValues: Record<string, string> = {};
  for (const name of params) {
    const value = args[name];
    pathValues[name] = typeof value === "string" ? value : String(value ?? "");
  }
  const rawQuery = args.query;
  const query: Record<string, QueryValue> = {};
  if (rawQuery !== null && typeof rawQuery === "object") {
    for (const [key, value] of Object.entries(rawQuery as Record<string, unknown>)) {
      if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
        query[key] = value;
      }
    }
  }
  return { pathParams: pathValues, query, body: args.body };
}

function makeTool(row: EndpointRow, options: ClientOptions): McpTool {
  const params = pathParams(row[1]);
  const client = createClient(options);
  const name = toolName(row);
  return {
    name,
    description: `${row[0]} ${row[1]} (${row[2]})`,
    method: row[0],
    path: row[1],
    inputSchema: schemaFor(row),
    handler: async (args: Record<string, unknown>): Promise<unknown> => {
      const parsed = splitArgs(args, params);
      const callArgs: Parameters<typeof client.call>[2] = {
        pathParams: parsed.pathParams,
        query: parsed.query,
      };
      if (parsed.body !== undefined) callArgs.body = parsed.body;
      return client.call(row[0], row[1], callArgs);
    },
  };
}

/** Build all MCP tools, optionally with custom client options. */
export function createTools(options: ClientOptions = {}): McpTool[] {
  return ENDPOINT_TABLE.map((row) => makeTool(row, options));
}

/** 100% of the operations exposed as MCP tools. */
export const MCP_TOOLS: readonly McpTool[] = createTools();

/** Look up a tool by name. */
export function getTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

/** Tool names in document order. */
export const MCP_TOOL_NAMES: readonly string[] = MCP_TOOLS.map((tool) => tool.name);
