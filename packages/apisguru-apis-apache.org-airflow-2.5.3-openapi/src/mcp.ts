/**
 * Semantic MCP (Model Context Protocol) server surface for the Apache Airflow
 * stable REST API (2.5.3).
 *
 * Every operation of the OpenAPI document is exposed as a tool with a strict
 * Zod `inputSchema` generated from the route table and an executable `handler`
 * wired to {@link AirflowClient}.
 */
import { z } from "zod";
import {
  AirflowClient,
  ENDPOINTS,
  pathParamNames,
  type EndpointDef,
  type JsonValue,
  type QueryParams,
} from "./client";

/** A single MCP tool exposing one Airflow REST operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (args: unknown, client: AirflowClient) => Promise<JsonValue>;
}

/** Integer-typed path parameters (everything else is a string). */
const INTEGER_PATH_PARAMS = new Set(["event_log_id", "import_error_id", "task_try_number"]);

/** Query parameters whose values are repeated arrays. */
const ARRAY_QUERY_PARAMS = new Set(["tags", "state", "pool", "queue", "update_mask"]);

/** Query parameters typed as numbers by the specification. */
const NUMBER_QUERY_PARAMS = new Set(["limit", "offset", "duration_gte", "duration_lte", "dataset_id", "source_map_index"]);

/** Query parameters typed as booleans by the specification. */
const BOOLEAN_QUERY_PARAMS = new Set(["only_active", "full_content", "deserialize"]);

function queryParamSchema(name: string): z.ZodTypeAny {
  const description = `Query parameter "${name}".`;
  if (ARRAY_QUERY_PARAMS.has(name)) {
    return z.array(z.string().min(1)).optional().describe(description);
  }
  if (NUMBER_QUERY_PARAMS.has(name)) {
    return z.number().optional().describe(description);
  }
  if (BOOLEAN_QUERY_PARAMS.has(name)) {
    return z.boolean().optional().describe(description);
  }
  return z.string().optional().describe(description);
}

function pathParamSchema(name: string): z.ZodTypeAny {
  if (INTEGER_PATH_PARAMS.has(name)) {
    return z.number().int().describe(`Path parameter "${name}".`);
  }
  return z.string().min(1).max(1024).describe(`Path parameter "${name}".`);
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
    description: `Calls ${def.method} ${def.path} on the Airflow stable REST API.`,
    method: def.method,
    path: def.path,
    inputSchema,
    handler: (args: unknown, client: AirflowClient): Promise<JsonValue> => {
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
export async function callMcpTool(name: string, args: unknown, client: AirflowClient): Promise<JsonValue> {
  const tool = MCP_TOOLS_BY_NAME.get(name);
  if (!tool) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(args, client);
}
