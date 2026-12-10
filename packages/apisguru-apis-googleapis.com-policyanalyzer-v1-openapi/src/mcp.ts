/**
 * Semantic MCP (Model Context Protocol) server surface for the Google Cloud
 * Policy Analyzer API v1.
 *
 * Every operation of the OpenAPI document is exposed as a tool with a strict
 * Zod `inputSchema` and an executable `handler` wired to
 * {@link PolicyAnalyzerClient}.
 */
import { z } from "zod";
import { PolicyAnalyzerClient } from "./client";
import type { QueryActivitiesParams } from "./types";

/** A single MCP tool exposing one Policy Analyzer operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (args: unknown, client: PolicyAnalyzerClient) => Promise<unknown>;
}

interface ToolConfig<S extends z.ZodTypeAny> {
  name: string;
  description: string;
  method: string;
  path: string;
  inputSchema: S;
  handler: (input: z.infer<S>, client: PolicyAnalyzerClient) => Promise<unknown>;
}

/**
 * Builds a strongly typed {@link McpTool}: the handler receives the validated
 * schema output, while the exported tool re-validates untrusted input and
 * always reports failures as a rejected promise.
 */
function defineTool<S extends z.ZodTypeAny>(config: ToolConfig<S>): McpTool {
  return {
    name: config.name,
    description: config.description,
    method: config.method,
    path: config.path,
    inputSchema: config.inputSchema,
    handler: async (args: unknown, client: PolicyAnalyzerClient): Promise<unknown> =>
      config.handler(config.inputSchema.parse(args), client),
  };
}

// ---- shared parameter schemas ---------------------------------------------

const parent = z
  .string()
  .min(1)
  .max(1024)
  .regex(
    /^projects\/[^/]+\/locations\/[^/]+\/activityTypes\/[^/]+$/,
    "parent must look like projects/{project}/locations/{location}/activityTypes/{activityType}"
  )
  .describe(
    "Required. Container resource on which to execute the request: " +
      "projects/[PROJECT_ID|PROJECT_NUMBER]/locations/[LOCATION]/activityTypes/[ACTIVITY_TYPE]"
  );

const filter = z
  .string()
  .max(4096)
  .optional()
  .describe(
    "Optional. Filter expression to restrict the returned activities, e.g. " +
      "`activities.full_resource_name {=} [STRING]` for serviceAccountLastAuthentication activities."
  );

const pageSize = z
  .number()
  .int()
  .optional()
  .describe("Optional. Maximum number of results to return. Max limit is 1000; non-positive values are ignored.");

const pageToken = z
  .string()
  .max(4096)
  .optional()
  .describe("Optional. Value of `nextPageToken` from the previous response to retrieve the next batch of results.");

const xgafv = z.enum(["1", "2"]).optional().describe("Optional. V1 error format.");
const accessToken = z.string().optional().describe("Optional. OAuth access token.");
const alt = z.enum(["json", "media", "proto"]).optional().describe("Optional. Data format for the response.");
const callback = z.string().optional().describe("Optional. JSONP callback name.");
const fields = z
  .string()
  .optional()
  .describe("Optional. Selector specifying which fields to include in a partial response.");
const key = z
  .string()
  .optional()
  .describe("Optional. API key identifying the project. Required unless an OAuth token is provided.");
const oauthToken = z.string().optional().describe("Optional. OAuth 2.0 token for the current user.");
const prettyPrint = z.boolean().optional().describe("Optional. Return the response with indentation and line breaks.");
const quotaUser = z
  .string()
  .max(40)
  .optional()
  .describe("Optional. Arbitrary string (max 40 characters) used for server-side quota accounting.");
const uploadProtocol = z.string().optional().describe("Optional. Upload protocol, e.g. `raw` or `multipart`.");
const uploadType = z.string().optional().describe("Optional. Legacy upload protocol for media requests, e.g. `media`.");

const queryActivitiesSchema = z
  .object({
    parent,
    filter,
    pageSize,
    pageToken,
    "$.xgafv": xgafv,
    access_token: accessToken,
    alt,
    callback,
    fields,
    key,
    oauth_token: oauthToken,
    prettyPrint,
    quotaUser,
    upload_protocol: uploadProtocol,
    uploadType,
  })
  .strict();

// ---- tools ---------------------------------------------------------------

/**
 * Every tool exposed by the MCP server, one per OpenAPI `(METHOD, path)` pair.
 */
export const MCP_TOOLS: readonly McpTool[] = [
  defineTool({
    name: "query_activities",
    description:
      "Queries policy activities on Google Cloud resources for a given activity type, " +
      "optionally filtered and paginated. Returns activities plus an optional nextPageToken.",
    method: "GET",
    path: "/v1/{parent}/activities:query",
    inputSchema: queryActivitiesSchema,
    handler: (input, client) => client.queryActivities(input as QueryActivitiesParams),
  }),
];

/** Convenience map of tool name to tool definition. */
export const MCP_TOOLS_BY_NAME: ReadonlyMap<string, McpTool> = new Map(MCP_TOOLS.map((tool) => [tool.name, tool]));

/**
 * Invokes an MCP tool by name with untrusted arguments.
 * Throws when the tool is unknown or the arguments fail schema validation.
 */
export async function callMcpTool(name: string, args: unknown, client: PolicyAnalyzerClient): Promise<unknown> {
  const tool = MCP_TOOLS_BY_NAME.get(name);
  if (!tool) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(args, client);
}
