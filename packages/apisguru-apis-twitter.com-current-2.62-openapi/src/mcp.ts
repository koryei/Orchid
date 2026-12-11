/**
 * Semantic MCP server for the Twitter API v2.
 *
 * Every tool is generated from the endpoint table: the Zod input schema is
 * built from the row's path parameters plus the common query/body fields, and
 * the handler dispatches through the SDK client.
 */
import { z } from "zod";
import { ENDPOINT_TABLE, pathParamNames } from "./endpoints/index";
import type { EndpointRow } from "./endpoints/index";
import { OrchidClient } from "./client";
import type { CallArgs, RequestOptions } from "./client";

/** Description of one MCP tool. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodType<Record<string, unknown>>;
  readonly handler: (input: unknown, options?: RequestOptions) => Promise<unknown>;
}

const PATH_PARAM_SCHEMA = z.union([z.string().min(1), z.number().int().nonnegative()]);

/** Build the strict input schema for one endpoint row. */
function schemaFor(row: EndpointRow): z.ZodType<Record<string, unknown>> {
  const shape: Record<string, z.ZodTypeAny> = {
    query: z.record(z.union([z.string(), z.number(), z.boolean(), z.array(z.string())])).optional(),
    headers: z.record(z.string()).optional(),
  };
  for (const name of pathParamNames(row.path)) shape[name] = PATH_PARAM_SCHEMA;
  if (row.method !== "GET") shape["body"] = z.unknown().optional();
  const base = z.object(shape).strict();
  return base.superRefine((value, ctx) => {
    for (const name of pathParamNames(row.path)) {
      if (value[name] === undefined) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, message: `Missing path parameter: ${name}` });
      }
    }
  });
}

/** Split validated tool input into SDK path params, query params and body. */
function toCallArgs(row: EndpointRow, input: Record<string, unknown>): CallArgs {
  const path: Record<string, string | number> = {};
  for (const name of pathParamNames(row.path)) {
    const value = input[name];
    if (typeof value === "string" || typeof value === "number") path[name] = value;
  }
  const args: CallArgs = { path };
  const query = input["query"];
  if (query && typeof query === "object") args.query = query as Record<string, unknown>;
  const headers = input["headers"];
  if (headers && typeof headers === "object") args.headers = headers as Record<string, string>;
  if ("body" in input) args.body = input["body"];
  return args;
}

function createTool(row: EndpointRow, defaultClient: OrchidClient): McpTool {
  const inputSchema = schemaFor(row);
  const params = pathParamNames(row.path);
  const suffix = params.length > 0 ? ` Path parameters: ${params.join(", ")}.` : "";
  return {
    name: row.operationId,
    description: `${row.method} ${row.path}.${suffix}`,
    method: row.method,
    path: row.path,
    inputSchema,
    handler: async (input: unknown, options: RequestOptions = {}): Promise<unknown> => {
      const parsed = inputSchema.parse(input ?? {}) as Record<string, unknown>;
      return defaultClient.callRow(row, toCallArgs(row, parsed), options);
    },
  };
}

/** Create the full tool set, optionally bound to a custom client. */
export function createMcpTools(client: OrchidClient = new OrchidClient()): McpTool[] {
  return ENDPOINT_TABLE.map((row) => createTool(row, client));
}

/** 100% of the operations of the OpenAPI document, as MCP tools. */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools();

/** Look up a tool by name. */
export function findMcpTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
