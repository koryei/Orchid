/**
 * Semantic MCP (Model Context Protocol) server surface for the Google Cloud
 * Recommender API v1.
 *
 * Every operation of the OpenAPI document is exposed as a tool with a strict
 * Zod `inputSchema` and an executable `handler` wired to {@link RecommenderClient}.
 */
import { z } from "zod";
import { RecommenderClient } from "./client";

/** A single MCP tool exposing one Recommender API operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (args: unknown, client: RecommenderClient) => Promise<unknown>;
}

interface ToolConfig<S extends z.ZodTypeAny> {
  name: string;
  description: string;
  method: string;
  path: string;
  inputSchema: S;
  handler: (input: z.infer<S>, client: RecommenderClient) => Promise<unknown>;
}

/**
 * Builds a strongly typed {@link McpTool}: the handler receives the validated
 * schema output, while the exported tool re-validates untrusted input.
 */
function defineTool<S extends z.ZodTypeAny>(config: ToolConfig<S>): McpTool {
  return {
    name: config.name,
    description: config.description,
    method: config.method,
    path: config.path,
    inputSchema: config.inputSchema,
    handler: (args: unknown, client: RecommenderClient): Promise<unknown> => config.handler(config.inputSchema.parse(args), client),
  };
}

// ---- shared parameter schemas ---------------------------------------------

const resourceName = z
  .string()
  .min(1)
  .max(1024)
  .regex(/^[A-Za-z0-9._~/-]+$/)
  .describe(
    "Required. Fully qualified resource name, e.g. projects/[PROJECT_NUMBER]/locations/[LOCATION]/recommenders/[RECOMMENDER_ID]/recommendations/[RECOMMENDATION_ID]"
  );

const parentName = z
  .string()
  .min(1)
  .max(1024)
  .regex(/^[A-Za-z0-9._~/-]+$/)
  .describe(
    "Required. Container resource, e.g. projects/[PROJECT_NUMBER]/locations/[LOCATION]/recommenders/[RECOMMENDER_ID] or projects/[PROJECT_NUMBER]/locations/[LOCATION]/insightTypes/[INSIGHT_TYPE_ID]"
  );

const commonParams = {
  "$.xgafv": z.enum(["1", "2"]).optional().describe("V1 error format."),
  access_token: z.string().optional().describe("OAuth access token."),
  alt: z.enum(["json", "media", "proto"]).optional().describe("Data format for response."),
  callback: z.string().optional().describe("JSONP callback name."),
  fields: z.string().optional().describe("Selector specifying which fields to include in a partial response."),
  key: z.string().optional().describe("API key identifying the project for quota and reports."),
  oauth_token: z.string().optional().describe("OAuth 2.0 token for the current user."),
  prettyPrint: z.boolean().optional().describe("Returns response with indentations and line breaks."),
  quotaUser: z.string().max(40).optional().describe("Arbitrary string assigned to a user for quota purposes."),
  upload_protocol: z.string().optional().describe("Upload protocol for media (e.g. \"raw\", \"multipart\")."),
  uploadType: z.string().optional().describe("Legacy upload protocol for media (e.g. \"media\", \"multipart\")."),
};

const listParams = {
  ...commonParams,
  filter: z.string().max(500).optional().describe("Optional. Filter expression restricting the results (AIP-160 syntax)."),
  pageSize: z.number().int().optional().describe("Optional. Maximum number of results to return."),
  pageToken: z.string().optional().describe("Optional. Token requesting the next page of results."),
};

const stateMetadata = z.record(z.string(), z.string()).optional().describe("State properties to include with this state.");

const annotationMap = z.record(z.string(), z.string()).optional().describe("Kubernetes-style annotation map.");

const generationParams = z.record(z.string(), z.unknown()).optional().describe("Generation configuration parameters.");

const markRequestSchema = z
  .object({
    etag: z.string().optional().describe("Fingerprint of the resource for optimistic locking."),
    stateMetadata,
  })
  .strict();

const recommenderConfigSchema = z
  .object({
    name: z.string().optional().describe("Name of the recommender config."),
    displayName: z.string().optional().describe("Human-readable name used in user interfaces."),
    etag: z.string().optional().describe("Fingerprint providing optimistic locking when updating."),
    annotations: annotationMap,
    revisionId: z.string().optional().describe("Output only. Immutable revision identifier."),
    updateTime: z.string().optional().describe("Last time the config was updated (RFC 3339)."),
    recommenderGenerationConfig: z
      .object({ params: generationParams })
      .strict()
      .optional()
      .describe("Configures generation of recommendations for this recommender."),
  })
  .strict();

const updateConfigParams = {
  ...commonParams,
  updateMask: z.string().optional().describe("The list of fields to be updated."),
  validateOnly: z.boolean().optional().describe("Validate and preview the change without applying it."),
};

// ---- tools ---------------------------------------------------------------

/**
 * Every tool exposed by the MCP server, one per OpenAPI `(METHOD, path)` pair.
 */
export const MCP_TOOLS: readonly McpTool[] = [
  defineTool({
    name: "get_recommendation",
    description: "Gets the requested recommendation. Requires recommender.*.get IAM permission for the recommender.",
    method: "GET",
    path: "/v1/{name}",
    inputSchema: z.object({ name: resourceName, ...commonParams }).strict(),
    handler: (input, client) => {
      const { name, ...params } = input;
      return client.getRecommendation(name, params);
    },
  }),
  defineTool({
    name: "update_recommender_config",
    description: "Updates a Recommender Config, creating a new revision of the config.",
    method: "PATCH",
    path: "/v1/{name}",
    inputSchema: z.object({ name: resourceName, body: recommenderConfigSchema, ...updateConfigParams }).strict(),
    handler: (input, client) => {
      const { name, body, ...params } = input;
      return client.updateRecommenderConfig(name, body, params);
    },
  }),
  defineTool({
    name: "mark_insight_accepted",
    description: "Marks an insight state as accepted so its content stops being updated. Requires recommender.*.update IAM permission.",
    method: "POST",
    path: "/v1/{name}:markAccepted",
    inputSchema: z.object({ name: resourceName, body: markRequestSchema, ...commonParams }).strict(),
    handler: (input, client) => {
      const { name, body, ...params } = input;
      return client.markInsightAccepted(name, body, params);
    },
  }),
  defineTool({
    name: "mark_recommendation_claimed",
    description: "Marks a recommendation state as claimed, freezing associated insights in the ACCEPTED state.",
    method: "POST",
    path: "/v1/{name}:markClaimed",
    inputSchema: z.object({ name: resourceName, body: markRequestSchema, ...commonParams }).strict(),
    handler: (input, client) => {
      const { name, body, ...params } = input;
      return client.markRecommendationClaimed(name, body, params);
    },
  }),
  defineTool({
    name: "mark_recommendation_dismissed",
    description: "Marks an ACTIVE recommendation back as DISMISSED.",
    method: "POST",
    path: "/v1/{name}:markDismissed",
    inputSchema: z.object({ name: resourceName, body: markRequestSchema, ...commonParams }).strict(),
    handler: (input, client) => {
      const { name, body, ...params } = input;
      return client.markRecommendationDismissed(name, body, params);
    },
  }),
  defineTool({
    name: "mark_recommendation_failed",
    description: "Marks a recommendation state as failed after the user applied it unsuccessfully.",
    method: "POST",
    path: "/v1/{name}:markFailed",
    inputSchema: z.object({ name: resourceName, body: markRequestSchema, ...commonParams }).strict(),
    handler: (input, client) => {
      const { name, body, ...params } = input;
      return client.markRecommendationFailed(name, body, params);
    },
  }),
  defineTool({
    name: "mark_recommendation_succeeded",
    description: "Marks a recommendation state as succeeded after the user applied it successfully.",
    method: "POST",
    path: "/v1/{name}:markSucceeded",
    inputSchema: z.object({ name: resourceName, body: markRequestSchema, ...commonParams }).strict(),
    handler: (input, client) => {
      const { name, body, ...params } = input;
      return client.markRecommendationSucceeded(name, body, params);
    },
  }),
  defineTool({
    name: "list_insights",
    description: "Lists insights for the specified Cloud Resource. Requires recommender.*.list IAM permission for the insight type.",
    method: "GET",
    path: "/v1/{parent}/insights",
    inputSchema: z.object({ parent: parentName, ...listParams }).strict(),
    handler: (input, client) => {
      const { parent, ...params } = input;
      return client.listInsights(parent, params);
    },
  }),
  defineTool({
    name: "list_recommendations",
    description: "Lists recommendations for the specified Cloud Resource. Requires recommender.*.list IAM permission for the recommender.",
    method: "GET",
    path: "/v1/{parent}/recommendations",
    inputSchema: z.object({ parent: parentName, ...listParams }).strict(),
    handler: (input, client) => {
      const { parent, ...params } = input;
      return client.listRecommendations(parent, params);
    },
  }),
];

/** Convenience map of tool name to tool definition. */
export const MCP_TOOLS_BY_NAME: ReadonlyMap<string, McpTool> = new Map(MCP_TOOLS.map((tool) => [tool.name, tool]));

/**
 * Invokes an MCP tool by name with untrusted arguments.
 * Throws when the tool is unknown or the arguments fail schema validation.
 */
export async function callMcpTool(name: string, args: unknown, client: RecommenderClient): Promise<unknown> {
  const tool = MCP_TOOLS_BY_NAME.get(name);
  if (!tool) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(args, client);
}
