/**
 * Semantic MCP (Model Context Protocol) server surface for the Apache Airflow
 * stable REST API (2.5.3).
 *
 * Every operation of the OpenAPI document is exposed as a tool with a strict
 * Zod `inputSchema` and an executable `handler` wired to {@link AirflowClient}.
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
const INTEGER_PATH_PARAMS = new Set(["event_log_id", "import_error_id", "map_index", "task_try_number"]);

/** Query parameters whose values are repeated arrays. */
const ARRAY_QUERY_PARAMS = new Set(["tags", "state", "pool", "queue", "update_mask"]);

/** Query parameters typed as numbers by the specification. */
const NUMBER_QUERY_PARAMS = new Set(["limit", "offset", "duration_gte", "duration_lte", "dataset_id", "source_map_index"]);

/** Query parameters typed as booleans by the specification. */
const BOOLEAN_QUERY_PARAMS = new Set([
  "only_active",
  "full_content",
  "deserialize",
]);

/** Documented constraints for individual query parameters. */
const QUERY_PARAM_DESCRIPTIONS: Readonly<Record<string, string>> = {
  limit: "The numbers of items to return (default 100).",
  offset: "The number of items to skip before collecting the result set.",
  order_by: "Field to order by; prefix with '-' to reverse the sort order.",
  update_mask: "Comma-separated list of fully qualified field names to update.",
  tags: "List of tags to filter results.",
  only_active: "Only filter active DAGs.",
  dag_id_pattern: "Only return DAGs with dag_ids matching this pattern.",
  state: "Filter by state; repeatable for an OR condition.",
  pool: "Filter by pool name; repeatable for an OR condition.",
  queue: "Filter by queue name; repeatable for an OR condition.",
  execution_date_gte: "Lower bound (inclusive) on execution date.",
  execution_date_lte: "Upper bound (inclusive) on execution date.",
  start_date_gte: "Lower bound (inclusive) on start date.",
  start_date_lte: "Upper bound (inclusive) on start date.",
  end_date_gte: "Lower bound (inclusive) on end date.",
  end_date_lte: "Upper bound (inclusive) on end date.",
  duration_gte: "Lower bound (inclusive) on duration.",
  duration_lte: "Upper bound (inclusive) on duration.",
  full_content: "Return the full log content instead of the first fragment.",
  map_index: "Filter on map index for mapped task instances.",
  token: "Continuation token for log fetching.",
  deserialize: "Deserialize the XCom value when using a custom XCom backend.",
  uri_pattern: "Only return datasets with uris matching this pattern.",
  dataset_id: "Filter dataset events by dataset id.",
  source_dag_id: "Filter dataset events by producing DAG id.",
  source_task_id: "Filter dataset events by producing task id.",
  source_run_id: "Filter dataset events by producing run id.",
  source_map_index: "Filter dataset events by producing map index.",
  warning_type: "Only return DAG warnings with this type.",
  dag_id: "Only return DAG warnings with this dag_id.",
};

function queryParamSchema(name: string): z.ZodTypeAny {
  const description = QUERY_PARAM_DESCRIPTIONS[name] ?? `Value for the "${name}" query parameter.`;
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
  if (INTEGER_PATH_PARAMS.has(name) && name !== "map_index") {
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
    description: `${def.summary} (${def.method} ${def.path})`,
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
