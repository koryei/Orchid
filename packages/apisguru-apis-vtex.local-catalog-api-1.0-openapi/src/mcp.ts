/**
 * Semantic MCP (Model Context Protocol) server surface for the VTEX Catalog API (1.0).
 *
 * Every operation of the OpenAPI document is exposed as a tool with a strict
 * Zod `inputSchema` and an executable `handler` wired to {@link CatalogClient}.
 */
import { z } from "zod";
import { CatalogClient } from "./client";
import type { ParamValue, QueryParams } from "./client";
import { OPERATIONS, pathParamNames } from "./operations";
import type { Operation } from "./operations";

/** A single MCP tool exposing one catalog operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (args: unknown, client: CatalogClient) => Promise<unknown>;
}

/** A path or query parameter accepted by an operation. */
const paramSchema = z.union([z.string().min(1), z.number().finite(), z.boolean()]);

/** Query values, including exploded arrays. */
const queryValueSchema = z.union([paramSchema, z.array(paramSchema).min(1)]);

/** Free-form JSON request body, validated as serialisable JSON. */
const jsonBodySchema: z.ZodType<unknown> = z.lazy(() =>
  z.union([
    z.string(),
    z.number().finite(),
    z.boolean(),
    z.null(),
    z.array(jsonBodySchema),
    z.record(z.string(), jsonBodySchema),
  ])
);

function buildInputSchema(operation: Operation): z.ZodTypeAny {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const name of pathParamNames(operation.path)) {
    shape[name] = paramSchema.describe(`Path parameter \`${name}\` of ${operation.method} ${operation.path}`);
  }
  if (operation.query.length > 0) {
    const queryShape: Record<string, z.ZodTypeAny> = {};
    for (const name of operation.query) {
      queryShape[name] = queryValueSchema.optional().describe(`Query parameter \`${name}\``);
    }
    shape.query = z.object(queryShape).strict().optional().describe("Optional query string parameters");
  }
  if (operation.body === "json") {
    shape.body = jsonBodySchema.optional().describe("JSON request body");
  } else if (operation.body === "form") {
    shape.body = jsonBodySchema.optional().describe("Multipart form fields (file contents)");
  }
  return z.object(shape).strict();
}

function toTool(operation: Operation): McpTool {
  const inputSchema = buildInputSchema(operation);
  const paramNames = pathParamNames(operation.path);
  return {
    name: operation.id,
    description: operation.summary,
    method: operation.method,
    path: operation.path,
    inputSchema,
    handler: async (args: unknown, client: CatalogClient): Promise<unknown> => {
      const parsed = inputSchema.parse(args) as Record<string, unknown>;
      const pathParams: Record<string, ParamValue> = {};
      for (const name of paramNames) {
        pathParams[name] = parsed[name] as ParamValue;
      }
      const query = parsed.query as QueryParams | undefined;
      const body = parsed.body;
      return client.call(operation.id, {
        pathParams,
        ...(query === undefined ? {} : { query }),
        ...(body === undefined ? {} : { body }),
      });
    },
  };
}

/** Every tool exposed by the MCP server, one per OpenAPI `(METHOD, path)` pair. */
export const MCP_TOOLS: readonly McpTool[] = OPERATIONS.map(toTool);

/** Convenience map of tool name to tool definition. */
export const MCP_TOOLS_BY_NAME: ReadonlyMap<string, McpTool> = new Map(MCP_TOOLS.map((tool) => [tool.name, tool]));

/**
 * Invokes an MCP tool by name with untrusted arguments.
 * Throws when the tool is unknown or the arguments fail schema validation.
 */
export async function callMcpTool(name: string, args: unknown, client: CatalogClient): Promise<unknown> {
  const tool = MCP_TOOLS_BY_NAME.get(name);
  if (!tool) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(args, client);
}
