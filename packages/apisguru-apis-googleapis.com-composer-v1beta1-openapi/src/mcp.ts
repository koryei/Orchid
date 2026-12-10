/**
 * Semantic MCP (Model Context Protocol) server surface for the Google Cloud
 * Composer API (v1beta1).
 *
 * Every operation of the OpenAPI document is exposed as a tool with a strict
 * Zod `inputSchema` and an executable `handler` wired to {@link ComposerClient}.
 */
import { z } from "zod";
import {
  ComposerClient,
  ENDPOINTS,
  pathParamNames,
  type EndpointDef,
  type JsonValue,
  type QueryParams,
} from "./client";

/** A single MCP tool exposing one Composer REST operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (args: unknown, client: ComposerClient) => Promise<JsonValue>;
}

/** Query parameters typed as integers by the specification. */
const NUMBER_QUERY_PARAMS = new Set(["pageSize"]);

/** Query parameters typed as booleans by the specification. */
const BOOLEAN_QUERY_PARAMS = new Set(["prettyPrint", "includePastReleases"]);

/** Query parameters restricted to a fixed set of values. */
const ENUM_QUERY_PARAMS: Readonly<Record<string, readonly string[]>> = {
  alt: ["json", "media", "proto"],
  "$.xgafv": ["1", "2"],
};

/** Documented constraints for individual query parameters. */
const QUERY_PARAM_DESCRIPTIONS: Readonly<Record<string, string>> = {
  "$.xgafv": "V1 error format.",
  access_token: "OAuth access token.",
  alt: "Data format for response.",
  callback: "JSONP callback name.",
  fields: "Selector specifying which fields to include in a partial response.",
  key: "API key identifying the project for quota and access.",
  oauth_token: "OAuth 2.0 token for the current user.",
  prettyPrint: "Returns the response with indentations and line breaks.",
  quotaUser: "Arbitrary string (max 40 characters) used for quota purposes.",
  upload_protocol: "Upload protocol for media (e.g. \"raw\", \"multipart\").",
  uploadType: "Legacy upload protocol for media (e.g. \"media\", \"multipart\").",
  updateMask: "Comma-separated list of fields, relative to Environment, to update.",
  filter: "Standard list filter expression.",
  pageSize: "Maximum number of items to return.",
  pageToken: "Continuation token from a previous list request.",
  includePastReleases: "Whether image versions from old releases should be included.",
};

function queryParamSchema(name: string): z.ZodTypeAny {
  const description = QUERY_PARAM_DESCRIPTIONS[name] ?? `Value for the "${name}" query parameter.`;
  const enumValues = ENUM_QUERY_PARAMS[name];
  if (enumValues) {
    return z.enum(enumValues as [string, ...string[]]).optional().describe(description);
  }
  if (NUMBER_QUERY_PARAMS.has(name)) {
    return z.number().int().optional().describe(description);
  }
  if (BOOLEAN_QUERY_PARAMS.has(name)) {
    return z.boolean().optional().describe(description);
  }
  return z.string().optional().describe(description);
}

function pathParamSchema(name: string): z.ZodTypeAny {
  return z
    .string()
    .min(1)
    .max(1024)
    .describe(`Resource name for the "${name}" path parameter.`);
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
    handler: (args: unknown, client: ComposerClient): Promise<JsonValue> => {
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
export async function callMcpTool(name: string, args: unknown, client: ComposerClient): Promise<JsonValue> {
  const tool = MCP_TOOLS_BY_NAME.get(name);
  if (!tool) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(args, client);
}
