/**
 * Semantic MCP (Model Context Protocol) server surface for the Azure API
 * Management workspace control plane (2022-09-01-preview).
 *
 * Every operation of the OpenAPI document becomes one tool. Each tool's strict
 * Zod `inputSchema` is generated from the row's path template parameters plus an
 * optional request body, and its `handler` executes against
 * {@link ApiManagementClient}.
 */
import { z } from "zod";
import { ApiManagementClient } from "./client";
import { ENDPOINT_TABLE, type EndpointRow, pathParameterNames, rowPath } from "./endpoints";

/** A single MCP tool exposing one control-plane operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly operationId: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (args: unknown, client: ApiManagementClient) => Promise<unknown>;
}

/** Arguments accepted by a generated tool, after schema validation. */
export type McpToolArgs = Record<string, unknown>;

const QUERY_VALUE = z.union([z.string(), z.number(), z.boolean()]);

const QUERY_SCHEMA = z
  .record(z.string(), QUERY_VALUE)
  .optional()
  .describe("OData query options such as $filter, $top, $skip or $orderby");

const API_VERSION_SCHEMA = z
  .string()
  .min(1)
  .optional()
  .describe("Overrides the default api-version query value for this call");

const BODY_SCHEMA = z.unknown().optional().describe("JSON request body for create or update operations");

const PATH_PARAM_SCHEMA = z.string().min(1).max(512);

/** Converts an OpenAPI operationId into a snake_case MCP tool name. */
export function toolNameFromOperationId(operationId: string): string {
  return operationId
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .replace(/[^A-Za-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .toLowerCase();
}

/** Names of the path parameters a row requires, in template order. */
export function rowPathParameters(row: EndpointRow): string[] {
  return pathParameterNames(rowPath(row));
}

/** Builds the strict input schema for a row from its path parameters. */
export function schemaForRow(row: EndpointRow): z.ZodType<McpToolArgs> {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const name of rowPathParameters(row)) {
    shape[name] = PATH_PARAM_SCHEMA.describe(`Path parameter {${name}}`);
  }
  shape.query = QUERY_SCHEMA;
  shape.body = BODY_SCHEMA;
  shape.apiVersion = API_VERSION_SCHEMA;
  return z.object(shape).strict() as unknown as z.ZodType<McpToolArgs>;
}

function readPathParams(names: readonly string[], parsed: McpToolArgs): Record<string, string> {
  const pathParams: Record<string, string> = {};
  for (const name of names) {
    const value = parsed[name];
    if (value === undefined || value === null) {
      throw new Error(`Missing required path parameter: ${name}`);
    }
    pathParams[name] = String(value);
  }
  return pathParams;
}

function readQuery(parsed: McpToolArgs): Record<string, string | number | boolean> | undefined {
  const raw = parsed.query;
  if (raw === undefined || raw === null) {
    return undefined;
  }
  if (typeof raw !== "object") {
    throw new Error("query must be an object of OData options");
  }
  const query: Record<string, string | number | boolean> = {};
  for (const [key, value] of Object.entries(raw as Record<string, unknown>)) {
    if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
      query[key] = value;
    }
  }
  return query;
}

/** Builds one MCP tool from one endpoint table row. */
export function toolForRow(row: EndpointRow): McpTool {
  const [method, , operationId] = row;
  const path = rowPath(row);
  const names = rowPathParameters(row);
  const inputSchema = schemaForRow(row);
  return {
    name: toolNameFromOperationId(operationId),
    description: `${method} ${path} - Azure API Management operation ${operationId}.`,
    operationId,
    method,
    path,
    inputSchema,
    handler: async (args: unknown, client: ApiManagementClient): Promise<unknown> => {
      const parsed = inputSchema.parse(args);
      const apiVersion = typeof parsed.apiVersion === "string" ? parsed.apiVersion : undefined;
      return client.call(operationId, {
        pathParams: readPathParams(names, parsed),
        query: readQuery(parsed),
        body: parsed.body,
        apiVersion,
      });
    },
  };
}

/**
 * Every tool exposed by the MCP server, one per OpenAPI `(METHOD, path)` pair.
 */
export const MCP_TOOLS: readonly McpTool[] = ENDPOINT_TABLE.map(toolForRow);

/** Convenience map of tool name to tool definition. */
export const MCP_TOOLS_BY_NAME: ReadonlyMap<string, McpTool> = new Map(MCP_TOOLS.map((tool) => [tool.name, tool]));

/**
 * Invokes an MCP tool by name with untrusted arguments.
 * Throws when the tool is unknown or the arguments fail schema validation.
 */
export async function callMcpTool(name: string, args: unknown, client: ApiManagementClient): Promise<unknown> {
  const tool = MCP_TOOLS_BY_NAME.get(name);
  if (!tool) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(args, client);
}
