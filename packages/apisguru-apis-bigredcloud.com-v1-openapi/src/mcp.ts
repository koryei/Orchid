/**
 * Semantic MCP server for the Big Red Cloud API v1.
 * Tools and their input schemas are generated from the shared endpoint table.
 */

import { z } from "zod";

import { BigRedCloudClient, pathParamNames, type ClientOptions } from "./client.js";
import { ENDPOINT_ROWS } from "./endpoints/index.js";

export interface McpToolInput {
  pathParams: Record<string, string | number>;
  query: Record<string, string | number | boolean>;
  body?: unknown;
}

export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<McpToolInput>;
  readonly handler: (input: McpToolInput) => Promise<unknown>;
}

type QueryValue = string | number | boolean | undefined;

function pathParamSchema(name: string): z.ZodType<string | number> {
  if (name === "id" || name === "itemId") {
    return z.union([z.number().int(), z.string().min(1)]).describe(`Path parameter ${name} (record identifier).`);
  }
  return z.string().min(1).describe(`Path parameter ${name}.`);
}

function buildInputSchema(path: string): z.ZodType<McpToolInput> {
  const pathShape: Record<string, z.ZodType<string | number>> = {};
  for (const name of pathParamNames(path)) {
    pathShape[name] = pathParamSchema(name);
  }
  const queryShape: Record<string, z.ZodType<QueryValue>> = {
    "$filter": z.string().optional().describe("OData filter expression, when the endpoint allows filtering."),
    "$orderby": z.string().optional().describe("OData ordering expression, for example id desc."),
    "$top": z.number().int().nonnegative().optional().describe("Maximum number of records to return."),
    "$skip": z.number().int().nonnegative().optional().describe("Number of records to skip."),
    "$select": z.string().optional().describe("Comma separated list of fields to project."),
    "$expand": z.string().optional().describe("Comma separated list of related entities to expand."),
    "$count": z.boolean().optional().describe("Include the total record count when supported."),
    timestamp: z.string().optional().describe("Concurrency timestamp (Base64) required by delete operations."),
    needBalance: z.boolean().optional().describe("When true the owner ledger balance is calculated."),
  };
  return z
    .object({
      pathParams: z.object(pathShape).strict().describe("Values for the path placeholders of this endpoint."),
      query: z.object(queryShape).strict().default({}).describe("OData and endpoint specific query options."),
      body: z.unknown().optional().describe("JSON request body for create, update and batch operations."),
    })
    .strict() as unknown as z.ZodType<McpToolInput>;
}

function toolName(operationId: string): string {
  return operationId
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .replace(/[^A-Za-z0-9]+/g, "_")
    .replace(/_+/g, "_")
    .toLowerCase()
    .replace(/^_+|_+$/g, "");
}

function buildTool(method: string, path: string, operationId: string, options: ClientOptions): McpTool {
  const schema = buildInputSchema(path);
  const params = pathParamNames(path);
  const summary = `${method} ${path}${params.length > 0 ? ` (path parameters: ${params.join(", ")})` : ""}`;
  return {
    name: toolName(operationId),
    description: `Big Red Cloud API operation ${operationId}: ${summary}.`,
    method,
    path,
    operationId,
    inputSchema: schema,
    handler: async (input: McpToolInput): Promise<unknown> => {
      const parsed = schema.parse(input);
      const client = new BigRedCloudClient(options);
      const query: Record<string, QueryValue> = { ...parsed.query };
      return client.request(method, path, {
        pathParams: parsed.pathParams,
        query,
        body: parsed.body,
      });
    },
  };
}

/** Every OpenAPI operation exposed as an MCP tool. */
export function createMcpTools(options: ClientOptions = {}): McpTool[] {
  return ENDPOINT_ROWS.map((row) => buildTool(row[0], row[1], row[2], options));
}

export const MCP_TOOLS: readonly McpTool[] = createMcpTools();

export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
