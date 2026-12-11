/**
 * Semantic MCP (Model Context Protocol) server surface for the Apache Airflow
 * stable REST API (2.5.3).
 *
 * Every operation of the OpenAPI document is exposed as a tool with a strict
 * Zod `inputSchema` generated from the route table and an executable `handler`
 * wired to {@link AirflowClient}. Schemas are bounded (length, depth, node
 * count) and reject prototype-pollution keys before any handler runs.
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
import { MAX_PATH_PARAM_LENGTH, findUnsafeJson, findUnsafePathValue } from "./security";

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

/** Longest accepted scalar query value. */
const MAX_QUERY_VALUE_LENGTH = 4096;

/** Largest accepted repeated query parameter. */
const MAX_QUERY_ARRAY_LENGTH = 100;

/** Longest accepted JSON body text before it is parsed. */
const MAX_BODY_TEXT_LENGTH = 1_000_000;

function queryParamSchema(name: string): z.ZodTypeAny {
  const description = `Query parameter "${name}".`;
  if (ARRAY_QUERY_PARAMS.has(name)) {
    return z
      .array(z.string().min(1).max(MAX_PATH_PARAM_LENGTH))
      .max(MAX_QUERY_ARRAY_LENGTH)
      .optional()
      .describe(description);
  }
  if (NUMBER_QUERY_PARAMS.has(name)) {
    return z.number().finite().optional().describe(description);
  }
  if (BOOLEAN_QUERY_PARAMS.has(name)) {
    return z.boolean().optional().describe(description);
  }
  return z.string().max(MAX_QUERY_VALUE_LENGTH).optional().describe(description);
}

function pathParamSchema(name: string): z.ZodTypeAny {
  if (INTEGER_PATH_PARAMS.has(name)) {
    return z.number().int().describe(`Path parameter "${name}".`);
  }
  return z
    .string()
    .min(1)
    .max(MAX_PATH_PARAM_LENGTH)
    .refine((value) => findUnsafePathValue(value, name) === undefined, {
      message: `Path parameter "${name}" contains traversal, control characters or a URL override`,
    })
    .describe(`Path parameter "${name}".`);
}

/**
 * Body schema. It validates the raw value with a read-only inspection instead
 * of copying it into a record, so a hostile `__proto__` key can never be
 * assigned (and therefore never pollute) during schema parsing.
 */
const bodySchema: z.ZodTypeAny = z
  .unknown()
  .optional()
  .superRefine((value: unknown, ctx: z.RefinementCtx) => {
    if (value === undefined) return;
    let candidate: unknown = value;
    if (typeof value === "string") {
      if (value.length > MAX_BODY_TEXT_LENGTH) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: `Body text exceeds ${MAX_BODY_TEXT_LENGTH} characters`,
        });
        return;
      }
      try {
        candidate = JSON.parse(value) as unknown;
      } catch {
        ctx.addIssue({ code: z.ZodIssueCode.custom, message: "Body text is not valid JSON" });
        return;
      }
    }
    if (typeof candidate !== "object" || candidate === null || Array.isArray(candidate)) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: "Body must be a JSON object" });
      return;
    }
    const problem = findUnsafeJson(candidate);
    if (problem) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: problem });
    }
  })
  .transform((value: unknown) => (typeof value === "string" ? (JSON.parse(value) as unknown) : value))
  .describe("JSON request body accepted by the operation.");

function buildInputSchema(def: EndpointDef): z.ZodTypeAny {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const name of pathParamNames(def.path)) {
    shape[name] = pathParamSchema(name);
  }
  for (const name of def.queryParams) {
    shape[name] = queryParamSchema(name);
  }
  if (def.hasBody) {
    shape.body = bodySchema;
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

/** Removes anything that looks like a credential from a diagnostic string. */
export function redactSecrets(message: string): string {
  return message
    .replace(/\b(Bearer|Basic)\s+[A-Za-z0-9._~+/=-]+/gi, "$1 REDACTED")
    .replace(/\beyJ[A-Za-z0-9._-]{16,}/g, "REDACTED");
}

function describeIssues(toolName: string, issues: readonly z.ZodIssue[]): string {
  const detail = issues
    .slice(0, 5)
    .map((issue) => `${issue.path.join(".") || "(root)"}: ${issue.message}`)
    .join("; ");
  return redactSecrets(`Invalid arguments for MCP tool "${toolName}": ${detail}`);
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
      const result = inputSchema.safeParse(args);
      if (!result.success) {
        return Promise.reject(new Error(describeIssues(def.operationId, result.error.issues)));
      }
      const parsed = result.data as Record<string, unknown>;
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
