/**
 * Semantic MCP (Model Context Protocol) server surface for the Meshery API
 * (0.4.27).
 *
 * Every operation of the OpenAPI document is exposed as a tool with a strict
 * Zod `inputSchema` derived from its path and query parameters, plus an
 * executable `handler` wired to {@link MesheryClient}. The tool list is built
 * from the shared operation table in `./endpoints`.
 */
import { z } from "zod";
import { ENDPOINTS, QUERY, pathParams } from "./endpoints";
import type { Row } from "./endpoints";
import { MesheryClient } from "./client";
import type { CallArgs, QueryParams } from "./client";

/** A single MCP tool exposing one Meshery API operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (args: unknown, client: MesheryClient) => Promise<unknown>;
}


/** Builds the strict input schema of one operation from its path and query parameters. */
function schemaFor(row: Row): z.ZodTypeAny {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const param of pathParams(row.path)) {
    shape[param] = z.string().min(1).describe(`Path parameter ${param}`);
  }
  for (const key of QUERY[row.path] ?? []) {
    shape[key] = z.string().optional().describe(`Query parameter ${key}`);
  }
  if (row.method !== "GET") {
    shape.body = z.unknown().optional().describe("Request body, as documented by the OpenAPI operation");
  }
  return z.object(shape).strict();
}

/** Turns validated tool arguments into SDK call arguments. */
function toCallArgs(row: Row, input: Record<string, unknown>): CallArgs {
  const params: Record<string, string> = {};
  for (const param of pathParams(row.path)) {
    params[param] = String(input[param]);
  }
  const query: QueryParams = {};
  for (const key of QUERY[row.path] ?? []) {
    const value = input[key];
    if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
      query[key] = value;
    }
  }
  return { params, query, body: input.body };
}

/** Builds one MCP tool from an operation row. */
function op(row: Row): McpTool {
  const inputSchema = schemaFor(row);
  return {
    name: row.name,
    description: `${row.method} ${row.path} — Meshery ${row.name.replace(/_/g, " ")} operation.`,
    method: row.method,
    path: row.path,
    inputSchema,
    handler: (args: unknown, client: MesheryClient): Promise<unknown> => {
      const parsed = inputSchema.parse(args) as Record<string, unknown>;
      return client.call(row, toCallArgs(row, parsed));
    },
  };
}

/**
 * Every tool exposed by the MCP server, one per OpenAPI `(METHOD, path)` pair.
 */
export const MCP_TOOLS: readonly McpTool[] = ENDPOINTS.map(op);

/** Convenience map of tool name to tool definition. */
export const MCP_TOOLS_BY_NAME: ReadonlyMap<string, McpTool> = new Map(
  MCP_TOOLS.map((tool) => [tool.name, tool])
);

/**
 * Invokes an MCP tool by name with untrusted arguments.
 * Throws when the tool is unknown or the arguments fail schema validation.
 */
export async function callMcpTool(
  name: string,
  args: unknown,
  client: MesheryClient
): Promise<unknown> {
  const tool = MCP_TOOLS_BY_NAME.get(name);
  if (!tool) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(args, client);
}
