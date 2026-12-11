/**
 * Semantic MCP (Model Context Protocol) server surface for the Google Cloud
 * Storage JSON API v1.
 *
 * Every operation of the OpenAPI document becomes a tool with a strict Zod
 * `inputSchema` generated from its path parameters (plus an optional `query`
 * object and, where the spec declares one, a `body`), and an executable
 * `handler` wired to {@link StorageClient}.
 */
import { z } from "zod";
import { StorageClient } from "./client";
import { ENDPOINT_ROWS, pathParamNames } from "./endpoints";
import type { EndpointRow } from "./endpoints";
import type { QueryValue } from "./http";

/** A single MCP tool exposing one storage operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (args: unknown, client: StorageClient) => Promise<unknown>;
}

const queryScalar = z.union([z.string(), z.number(), z.boolean(), z.array(z.union([z.string(), z.number()]))]);

const querySchema = z
  .record(z.string(), queryScalar)
  .describe("Query string parameters, for example projection, pageToken or maxResults");

const bodySchema = z.record(z.string(), z.unknown()).describe("JSON request body");

/** Converts an operationId such as `storage.buckets.list` into `storage_buckets_list`. */
export function toolNameOf(operationId: string): string {
  return operationId
    .replace(/[^A-Za-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .toLowerCase();
}

/** Builds the strict input schema for one endpoint row. */
export function schemaForRow(row: EndpointRow): z.ZodObject<Record<string, z.ZodTypeAny>> {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const name of pathParamNames(row[1])) {
    shape[name] = z
      .string()
      .min(1)
      .describe(`Path parameter ${name} of ${row[0]} ${row[1]}`);
  }
  shape["query"] = querySchema.optional();
  if (row[3]) {
    shape["body"] = bodySchema.optional();
  }
  return z.object(shape).strict();
}

function handlerForRow(row: EndpointRow): (args: unknown, client: StorageClient) => Promise<unknown> {
  const schema = schemaForRow(row);
  return async (args: unknown, client: StorageClient): Promise<unknown> => {
    const input = schema.parse(args) as Record<string, unknown>;
    const pathParams: Record<string, string> = {};
    for (const name of pathParamNames(row[1])) {
      const value = input[name];
      if (typeof value === "string") pathParams[name] = value;
    }
    const query = input["query"] as Record<string, QueryValue> | undefined;
    const body = input["body"];
    return client.call(row[0], row[1], { pathParams, query, body });
  };
}

function describeRow(row: EndpointRow): string {
  const params = pathParamNames(row[1]);
  const suffix = params.length > 0 ? ` (path parameters: ${params.join(", ")})` : "";
  return `${row[2]}: ${row[0]} ${row[1]}${suffix}`;
}

/** Every tool exposed by the MCP server, one per OpenAPI `(METHOD, path)` pair. */
export const MCP_TOOLS: readonly McpTool[] = ENDPOINT_ROWS.map((row) => ({
  name: toolNameOf(row[2]),
  description: describeRow(row),
  method: row[0],
  path: row[1],
  inputSchema: schemaForRow(row),
  handler: handlerForRow(row),
}));

/** Convenience map of tool name to tool definition. */
export const MCP_TOOLS_BY_NAME: ReadonlyMap<string, McpTool> = new Map(MCP_TOOLS.map((tool) => [tool.name, tool]));

/**
 * Invokes an MCP tool by name with untrusted arguments.
 * Throws when the tool is unknown or the arguments fail schema validation.
 */
export async function callMcpTool(name: string, args: unknown, client: StorageClient): Promise<unknown> {
  const tool = MCP_TOOLS_BY_NAME.get(name);
  if (!tool) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(args, client);
}
