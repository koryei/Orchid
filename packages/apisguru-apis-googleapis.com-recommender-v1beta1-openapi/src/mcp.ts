/**
 * Semantic MCP server for the Google Cloud Recommender API (v1beta1).
 *
 * Every OpenAPI operation is exposed as an MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import type { RecommenderClient } from "./client";
import { RecommenderClient as RecommenderClientImpl } from "./client";
import type { GoogleApiQueryParams, QueryParams } from "./client";

/** The system query parameters Google APIs accept on every request. */
const systemParameters = {
  "$.xgafv": z.enum(["1", "2"]).describe("V1 error format.").optional(),
  access_token: z.string().describe("OAuth access token.").optional(),
  alt: z.enum(["json", "media", "proto"]).describe("Data format for response.").optional(),
  callback: z.string().describe("JSONP callback.").optional(),
  fields: z
    .string()
    .describe("Selector specifying which fields to include in a partial response.")
    .optional(),
  key: z
    .string()
    .describe("API key identifying your project for access, quota and reports.")
    .optional(),
  oauth_token: z.string().describe("OAuth 2.0 token for the current user.").optional(),
  prettyPrint: z
    .boolean()
    .describe("Returns the response with indentations and line breaks.")
    .optional(),
  quotaUser: z
    .string()
    .max(40)
    .describe("Opaque string used for quota purposes, at most 40 characters.")
    .optional(),
  upload_protocol: z
    .string()
    .describe('Upload protocol for media (e.g. "raw", "multipart").')
    .optional(),
  uploadType: z
    .string()
    .describe('Legacy upload protocol for media (e.g. "media", "multipart").')
    .optional(),
};

/** Resource name of a Google Cloud resource, e.g. `projects/1/locations/global`. */
const resourceName = z
  .string()
  .min(1)
  .describe("Google Cloud resource name, e.g. projects/123/locations/global/recommenders/ID.");

/** Pagination query fields shared by the collection operations. */
const paginationFields = {
  pageSize: z.number().int().describe("Maximum number of results per page.").optional(),
  pageToken: z
    .string()
    .describe("Page token received from a previous call to fetch the next page.")
    .optional(),
};

/** Filter query field shared by the filtered collection operations. */
const filterField = {
  filter: z
    .string()
    .max(500)
    .describe("AIP-160 filter expression restricting the returned resources.")
    .optional(),
};

/** State metadata map accepted by the mark operations. */
const stateMetadataSchema = z.record(
  z.string().regex(/^[a-z0-9]{0,62}$/),
  z.string().regex(/^[a-zA-Z0-9_./-]{0,255}$/),
);

/** Free-form state metadata map accepted by `markInsightAccepted`. */
const insightStateMetadataSchema = z.record(z.string());

/** Request body for `markInsightAccepted`. */
export const markInsightAcceptedBodySchema = z
  .object({
    etag: z.string().min(1).describe("Fingerprint of the insight, for optimistic locking."),
    stateMetadata: insightStateMetadataSchema
      .describe("State properties to include with this state. Full replace of the current map.")
      .optional(),
  })
  .strict();

/** Request body for `markRecommendationClaimed`. */
export const markRecommendationClaimedBodySchema = z
  .object({
    etag: z.string().min(1).describe("Fingerprint of the recommendation, for optimistic locking."),
    stateMetadata: stateMetadataSchema
      .describe("State properties to include, overwriting the existing map.")
      .optional(),
  })
  .strict();

/** Request body for `markRecommendationDismissed`. */
export const markRecommendationDismissedBodySchema = z
  .object({
    etag: z.string().describe("Fingerprint of the recommendation, for optimistic locking.").optional(),
  })
  .strict();

/** Request body for `markRecommendationFailed`. */
export const markRecommendationFailedBodySchema = z
  .object({
    etag: z.string().min(1).describe("Fingerprint of the recommendation, for optimistic locking."),
    stateMetadata: stateMetadataSchema
      .describe("State properties to include, overwriting the existing map.")
      .optional(),
  })
  .strict();

/** Request body for `markRecommendationSucceeded`. */
export const markRecommendationSucceededBodySchema = z
  .object({
    etag: z.string().min(1).describe("Fingerprint of the recommendation, for optimistic locking."),
    stateMetadata: stateMetadataSchema
      .describe("State properties to include, overwriting the existing map.")
      .optional(),
  })
  .strict();

/** Generation parameters of a recommender config. */
const recommenderGenerationConfigSchema = z
  .object({
    params: z
      .record(z.unknown())
      .describe("Parameters applied to all recommendation subtypes.")
      .optional(),
  })
  .strict();

/** Request body for `updateRecommenderConfig`. */
export const recommenderConfigSchema = z
  .object({
    annotations: z
      .record(z.string())
      .describe("Kubernetes-style annotations, at most 256k of keys and values combined.")
      .optional(),
    displayName: z.string().describe("Human-readable name used in user interfaces.").optional(),
    etag: z.string().describe("Fingerprint of the config, for optimistic locking.").optional(),
    name: z.string().describe("Name of the recommender config.").optional(),
    recommenderGenerationConfig: recommenderGenerationConfigSchema.optional(),
    revisionId: z.string().describe("Output only. Immutable revision id of the config.").optional(),
    updateTime: z.string().describe("Last time the config was updated.").optional(),
  })
  .strict();

/** Schema for the `insightTypes.list` operation. */
export const insightTypesListInputSchema = z.object({ ...paginationFields, ...systemParameters }).strict();

/** Schema for the `recommenders.list` operation. */
export const recommendersListInputSchema = z.object({ ...paginationFields, ...systemParameters }).strict();

/** Schema for `recommendations.get` and any other `{name}` read operation. */
export const nameInputSchema = z.object({ name: resourceName, ...systemParameters }).strict();

/** Schema for the `{name}` recommender config update operation. */
export const updateConfigInputSchema = z
  .object({
    name: resourceName,
    updateMask: z.string().describe("The list of fields to be updated.").optional(),
    validateOnly: z
      .boolean()
      .describe("Validate and preview the change without applying it.")
      .optional(),
    body: recommenderConfigSchema,
    ...systemParameters,
  })
  .strict();

/** Schema for the `{name}/locations` list operation. */
export const locationsListInputSchema = z
  .object({ name: resourceName, ...filterField, ...paginationFields, ...systemParameters })
  .strict();

/** Schema for the `{parent}/insights` list operation. */
export const insightsListInputSchema = z
  .object({ parent: resourceName, ...filterField, ...paginationFields, ...systemParameters })
  .strict();

/** Schema for the `{parent}/recommendations` list operation. */
export const recommendationsListInputSchema = z
  .object({ parent: resourceName, ...filterField, ...paginationFields, ...systemParameters })
  .strict();

/** Schema for the `{name}:markAccepted` operation. */
export const markAcceptedInputSchema = z
  .object({ name: resourceName, body: markInsightAcceptedBodySchema, ...systemParameters })
  .strict();

/** Schema for the `{name}:markClaimed` operation. */
export const markClaimedInputSchema = z
  .object({ name: resourceName, body: markRecommendationClaimedBodySchema, ...systemParameters })
  .strict();

/** Schema for the `{name}:markDismissed` operation. */
export const markDismissedInputSchema = z
  .object({ name: resourceName, body: markRecommendationDismissedBodySchema, ...systemParameters })
  .strict();

/** Schema for the `{name}:markFailed` operation. */
export const markFailedInputSchema = z
  .object({ name: resourceName, body: markRecommendationFailedBodySchema, ...systemParameters })
  .strict();

/** Schema for the `{name}:markSucceeded` operation. */
export const markSucceededInputSchema = z
  .object({ name: resourceName, body: markRecommendationSucceededBodySchema, ...systemParameters })
  .strict();

/** A single MCP tool definition. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  /** HTTP method of the underlying OpenAPI operation. */
  readonly method: string;
  /** Path template of the underlying OpenAPI operation. */
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<unknown, z.ZodTypeDef, unknown>;
  /** Executes the tool against a configured SDK client. */
  readonly handler: (client: RecommenderClient, args: unknown) => Promise<unknown>;
}

/**
 * Collects the query parameters of a validated tool input, dropping path
 * parameters, request bodies and unset values.
 */
function queryOf(parsed: object, omit: readonly string[] = []): QueryParams {
  const query: Record<string, QueryValue> = {};
  for (const [key, value] of Object.entries(parsed)) {
    if (omit.includes(key)) continue;
    if (value === undefined || value === null) continue;
    if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
      query[key] = value;
    }
  }
  return query;
}

type QueryValue = GoogleApiQueryParams[string];

/** Manifest of every MCP tool exposed by this server. */
export const MCP_TOOLS: readonly McpTool[] = [
  {
    name: "insight_types_list",
    description:
      "Lists available InsightTypes. No IAM permissions are required. Supports pageSize and pageToken.",
    method: "GET",
    path: "/v1beta1/insightTypes",
    operationId: "recommender.insightTypes.list",
    inputSchema: insightTypesListInputSchema,
    handler: async (client, args) => client.listInsightTypes(queryOf(insightTypesListInputSchema.parse(args))),
  },
  {
    name: "recommenders_list",
    description:
      "Lists all available Recommenders. No IAM permissions are required. Supports pageSize and pageToken.",
    method: "GET",
    path: "/v1beta1/recommenders",
    operationId: "recommender.recommenders.list",
    inputSchema: recommendersListInputSchema,
    handler: async (client, args) => client.listRecommenders(queryOf(recommendersListInputSchema.parse(args))),
  },
  {
    name: "recommendation_get",
    description:
      "Gets the requested recommendation by name. Requires the recommender.*.get IAM permission for the specified recommender.",
    method: "GET",
    path: "/v1beta1/{name}",
    operationId: "recommender.projects.locations.recommenders.recommendations.get",
    inputSchema: nameInputSchema,
    handler: async (client, args) => {
      const input = nameInputSchema.parse(args);
      return client.getRecommendation(input.name, queryOf(input, ["name"]));
    },
  },
  {
    name: "recommender_config_update",
    description:
      "Updates a Recommender Config, creating a new revision of the config. Supports updateMask and validateOnly.",
    method: "PATCH",
    path: "/v1beta1/{name}",
    operationId: "recommender.projects.locations.recommenders.updateConfig",
    inputSchema: updateConfigInputSchema,
    handler: async (client, args) => {
      const input = updateConfigInputSchema.parse(args);
      return client.updateRecommenderConfig(input.name, input.body, queryOf(input, ["name", "body"]));
    },
  },
  {
    name: "locations_list",
    description:
      "Lists locations with recommendations or insights for a resource. Supports filter, pageSize and pageToken.",
    method: "GET",
    path: "/v1beta1/{name}/locations",
    operationId: "recommender.projects.locations.list",
    inputSchema: locationsListInputSchema,
    handler: async (client, args) => {
      const input = locationsListInputSchema.parse(args);
      return client.listLocations(input.name, queryOf(input, ["name"]));
    },
  },
  {
    name: "insight_mark_accepted",
    description:
      "Marks the Insight state as Accepted, stopping the insight content from being updated. Requires the recommender.*.update IAM permission.",
    method: "POST",
    path: "/v1beta1/{name}:markAccepted",
    operationId: "recommender.projects.locations.insightTypes.insights.markAccepted",
    inputSchema: markAcceptedInputSchema,
    handler: async (client, args) => {
      const input = markAcceptedInputSchema.parse(args);
      return client.markInsightAccepted(input.name, input.body, queryOf(input, ["name", "body"]));
    },
  },
  {
    name: "recommendation_mark_claimed",
    description:
      "Marks the Recommendation state as Claimed, indicating the recommendation is being applied. Requires the recommender.*.update IAM permission.",
    method: "POST",
    path: "/v1beta1/{name}:markClaimed",
    operationId: "recommender.projects.locations.recommenders.recommendations.markClaimed",
    inputSchema: markClaimedInputSchema,
    handler: async (client, args) => {
      const input = markClaimedInputSchema.parse(args);
      return client.markRecommendationClaimed(input.name, input.body, queryOf(input, ["name", "body"]));
    },
  },
  {
    name: "recommendation_mark_dismissed",
    description:
      "Marks an ACTIVE Recommendation as Dismissed. Requires the recommender.*.update IAM permission.",
    method: "POST",
    path: "/v1beta1/{name}:markDismissed",
    operationId: "recommender.projects.locations.recommenders.recommendations.markDismissed",
    inputSchema: markDismissedInputSchema,
    handler: async (client, args) => {
      const input = markDismissedInputSchema.parse(args);
      return client.markRecommendationDismissed(input.name, input.body, queryOf(input, ["name", "body"]));
    },
  },
  {
    name: "recommendation_mark_failed",
    description:
      "Marks the Recommendation state as Failed after the suggested change was applied unsuccessfully. Requires the recommender.*.update IAM permission.",
    method: "POST",
    path: "/v1beta1/{name}:markFailed",
    operationId: "recommender.projects.locations.recommenders.recommendations.markFailed",
    inputSchema: markFailedInputSchema,
    handler: async (client, args) => {
      const input = markFailedInputSchema.parse(args);
      return client.markRecommendationFailed(input.name, input.body, queryOf(input, ["name", "body"]));
    },
  },
  {
    name: "recommendation_mark_succeeded",
    description:
      "Marks the Recommendation state as Succeeded after the suggested change was applied successfully. Requires the recommender.*.update IAM permission.",
    method: "POST",
    path: "/v1beta1/{name}:markSucceeded",
    operationId: "recommender.projects.locations.recommenders.recommendations.markSucceeded",
    inputSchema: markSucceededInputSchema,
    handler: async (client, args) => {
      const input = markSucceededInputSchema.parse(args);
      return client.markRecommendationSucceeded(input.name, input.body, queryOf(input, ["name", "body"]));
    },
  },
  {
    name: "insights_list",
    description:
      "Lists insights for the specified Cloud Resource. Requires the recommender.*.list IAM permission for the insight type. Supports filter, pageSize and pageToken.",
    method: "GET",
    path: "/v1beta1/{parent}/insights",
    operationId: "recommender.projects.locations.insightTypes.insights.list",
    inputSchema: insightsListInputSchema,
    handler: async (client, args) => {
      const input = insightsListInputSchema.parse(args);
      return client.listInsights(input.parent, queryOf(input, ["parent"]));
    },
  },
  {
    name: "recommendations_list",
    description:
      "Lists recommendations for the specified Cloud Resource. Requires the recommender.*.list IAM permission for the recommender. Supports filter, pageSize and pageToken.",
    method: "GET",
    path: "/v1beta1/{parent}/recommendations",
    operationId: "recommender.projects.locations.recommenders.recommendations.list",
    inputSchema: recommendationsListInputSchema,
    handler: async (client, args) => {
      const input = recommendationsListInputSchema.parse(args);
      return client.listRecommendations(input.parent, queryOf(input, ["parent"]));
    },
  },
];

/** Look up a tool by its MCP name. */
export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

/** Validate tool arguments and run the matching handler. */
export async function callTool(client: RecommenderClient, name: string, args: unknown): Promise<unknown> {
  const tool = findTool(name);
  if (!tool) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(client, args);
}

/** A minimal MCP server facade bound to one SDK client. */
export interface McpServer {
  readonly tools: readonly McpTool[];
  callTool(name: string, args: unknown): Promise<unknown>;
}

/** Create an MCP server bound to the given client (or a default one). */
export function createMcpServer(client: RecommenderClient = new RecommenderClientImpl()): McpServer {
  return {
    tools: MCP_TOOLS,
    callTool: (name, args) => callTool(client, name, args),
  };
}
