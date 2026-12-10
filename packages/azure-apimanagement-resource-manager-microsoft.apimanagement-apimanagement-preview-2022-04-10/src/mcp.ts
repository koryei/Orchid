/**
 * Semantic MCP (Model Context Protocol) server surface for the Azure API
 * Management resource manager API (Microsoft.ApiManagement, 2022-04-01-preview).
 *
 * Every operation of the OpenAPI document is exposed as a tool with a strict
 * Zod `inputSchema` and an executable `handler` wired to
 * {@link ApiManagementClient}.
 */
import { z } from "zod";
import {
  ApiManagementClient,
  ENDPOINTS,
  pathParamNames,
  type EndpointDef,
  type JsonValue,
  type QueryParams,
} from "./client";

/** A single MCP tool exposing one ARM operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (args: unknown, client: ApiManagementClient) => Promise<JsonValue>;
}

/** Query parameters typed as numbers by the specification. */
const NUMBER_QUERY_PARAMS = new Set(["$top", "$skip"]);

/** Query parameters typed as booleans by the specification. */
const BOOLEAN_QUERY_PARAMS = new Set(["includeNotTaggedProducts"]);

/** Documented constraints for individual query parameters. */
const QUERY_PARAM_DESCRIPTIONS: Readonly<Record<string, string>> = {
  $filter:
    "OData filter. Filterable fields: name, displayName, description, terms, state. Operators: ge, le, eq, ne, gt, lt. Functions: substringof, contains, startswith, endswith.",
  $top: "Number of records to return.",
  $skip: "Number of records to skip.",
  includeNotTaggedProducts: "Include not tagged Products.",
  "api-version": "ARM API version; defaults to 2022-04-01-preview.",
};

function queryParamSchema(name: string): z.ZodTypeAny {
  const description = QUERY_PARAM_DESCRIPTIONS[name] ?? `Value for the "${name}" query parameter.`;
  if (NUMBER_QUERY_PARAMS.has(name)) {
    return z.number().int().min(0).optional().describe(description);
  }
  if (BOOLEAN_QUERY_PARAMS.has(name)) {
    return z.boolean().optional().describe(description);
  }
  return z.string().min(1).max(2048).optional().describe(description);
}

function pathParamSchema(name: string): z.ZodTypeAny {
  return z
    .string()
    .min(1)
    .max(256)
    .regex(/^[^/\\]+$/, `${name} must not contain path separators`)
    .describe(`Path parameter "${name}".`);
}

function buildInputSchema(def: EndpointDef): z.ZodTypeAny {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const name of pathParamNames(def.path)) {
    shape[name] = pathParamSchema(name);
  }
  for (const name of def.queryParams) {
    shape[name] = queryParamSchema(name);
  }
  if (def.hasBody) {
    shape.body = z
      .record(z.string(), z.unknown())
      .describe("JSON request body accepted by the operation.")
      .optional();
  }
  return z.object(shape).strict();
}

function toQuery(input: Record<string, unknown>, def: EndpointDef): QueryParams | undefined {
  const query: QueryParams = {};
  let present = false;
  for (const name of def.queryParams) {
    const value = input[name];
    if (value === undefined) continue;
    present = true;
    query[name] = Array.isArray(value)
      ? (value as unknown[]).map((item) => String(item))
      : (value as string | number | boolean);
  }
  return present ? query : undefined;
}

function toPathParams(input: Record<string, unknown>, def: EndpointDef): Record<string, string | number> {
  const params: Record<string, string | number> = {};
  for (const name of pathParamNames(def.path)) {
    const value = input[name];
    if (typeof value === "number") {
      params[name] = value;
    } else if (typeof value === "string") {
      params[name] = value;
    }
  }
  return params;
}

/**
 * Builds one strongly typed MCP tool: the handler re-validates untrusted
 * arguments against the tool's strict schema before touching the network.
 */
function defineTool(def: EndpointDef): McpTool {
  const inputSchema = buildInputSchema(def);
  return {
    name: def.operationId,
    description: `${def.summary} (${def.method} ${def.path})`,
    method: def.method,
    path: def.path,
    inputSchema,
    handler: (args: unknown, client: ApiManagementClient): Promise<JsonValue> => {
      const parsed = inputSchema.parse(args) as Record<string, unknown>;
      return client.request<JsonValue>(def.method, def.path, {
        pathParams: toPathParams(parsed, def),
        query: toQuery(parsed, def),
        body: def.hasBody ? parsed.body : undefined,
      });
    },
  };
}

/** Every tool exposed by the MCP server: one per OpenAPI `(METHOD, path)` pair. */
export const MCP_TOOLS: readonly McpTool[] = ENDPOINTS.map(defineTool);

/** Convenience map of tool name to tool definition. */
export const MCP_TOOLS_BY_NAME: ReadonlyMap<string, McpTool> = new Map(MCP_TOOLS.map((tool) => [tool.name, tool]));

/**
 * Invokes an MCP tool by name with untrusted arguments.
 * Throws when the tool is unknown or the arguments fail schema validation.
 */
export async function callMcpTool(name: string, args: unknown, client: ApiManagementClient): Promise<JsonValue> {
  const tool = MCP_TOOLS_BY_NAME.get(name);
  if (!tool) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(args, client);
}
