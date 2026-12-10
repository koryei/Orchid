/**
 * Semantic MCP (Model Context Protocol) server surface for the Google Play
 * Game Services Publishing API `v1configuration`.
 *
 * Every operation of the OpenAPI document is exposed as a tool with a strict
 * Zod `inputSchema` and an executable `handler` wired to
 * {@link GamesConfigurationClient}.
 */
import { z } from "zod";
import { GamesConfigurationClient } from "./client";

/** A single MCP tool exposing one configuration operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (args: unknown, client: GamesConfigurationClient) => Promise<unknown>;
}

interface ToolConfig<S extends z.ZodTypeAny> {
  name: string;
  description: string;
  method: string;
  path: string;
  inputSchema: S;
  handler: (input: z.infer<S>, client: GamesConfigurationClient) => Promise<unknown>;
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
    handler: (args: unknown, client: GamesConfigurationClient): Promise<unknown> =>
      config.handler(config.inputSchema.parse(args), client),
  };
}

// ---- shared parameter schemas ---------------------------------------------

const achievementId = z.string().min(1).max(256).describe("The ID of the achievement used by this method");
const leaderboardId = z.string().min(1).max(256).describe("The ID of the leaderboard");
const applicationId = z
  .string()
  .min(1)
  .max(256)
  .describe("The application ID from the Google Play developer console");

/** Google discovery-style query parameters shared by every operation. */
const googleQuery = {
  xgafv: z.enum(["1", "2"]).optional().describe("V1 error format"),
  access_token: z.string().optional().describe("OAuth access token"),
  alt: z.enum(["json", "media", "proto"]).optional().describe("Data format for response"),
  callback: z.string().optional().describe("JSONP callback"),
  fields: z.string().optional().describe("Selector specifying which fields to include in a partial response"),
  key: z.string().optional().describe("API key identifying your project"),
  oauth_token: z.string().optional().describe("OAuth 2.0 token for the current user"),
  prettyPrint: z.boolean().optional().describe("Returns response with indentations and line breaks"),
  quotaUser: z.string().max(40).optional().describe("Arbitrary string assigned to a user for quota purposes"),
  upload_protocol: z.string().optional().describe("Upload protocol for media"),
  uploadType: z.string().optional().describe("Legacy upload protocol for media"),
};

const listQuery = {
  ...googleQuery,
  maxResults: z
    .number()
    .int()
    .nonnegative()
    .optional()
    .describe("The maximum number of resource configurations to return in the response"),
  pageToken: z.string().optional().describe("The token returned by the previous request"),
};

const localizedString = z
  .object({
    kind: z.string().optional(),
    locale: z.string().optional(),
    value: z.string().optional(),
  })
  .strict();

const localizedStringBundle = z
  .object({
    kind: z.string().optional(),
    translations: z.array(localizedString).optional(),
  })
  .strict();

const achievementDetail = z
  .object({
    description: localizedStringBundle.optional(),
    iconUrl: z.string().optional(),
    kind: z.string().optional(),
    name: localizedStringBundle.optional(),
    pointValue: z.number().int().optional(),
    sortRank: z.number().int().optional(),
  })
  .strict();

const achievementBody = z
  .object({
    achievementType: z.enum(["ACHIEVEMENT_TYPE_UNSPECIFIED", "STANDARD", "INCREMENTAL"]).optional(),
    draft: achievementDetail.optional(),
    id: z.string().optional(),
    initialState: z.enum(["INITIAL_STATE_UNSPECIFIED", "HIDDEN", "REVEALED"]).optional(),
    kind: z.string().optional(),
    published: achievementDetail.optional(),
    stepsToUnlock: z.number().int().optional(),
    token: z.string().optional(),
  })
  .strict();

const numberAffix = z
  .object({
    few: localizedStringBundle.optional(),
    many: localizedStringBundle.optional(),
    one: localizedStringBundle.optional(),
    other: localizedStringBundle.optional(),
    two: localizedStringBundle.optional(),
    zero: localizedStringBundle.optional(),
  })
  .strict();

const numberFormat = z
  .object({
    currencyCode: z.string().optional(),
    numDecimalPlaces: z.number().int().optional(),
    numberFormatType: z.enum(["NUMBER_FORMAT_TYPE_UNSPECIFIED", "NUMERIC", "TIME_DURATION", "CURRENCY"]).optional(),
    suffix: numberAffix.optional(),
  })
  .strict();

const leaderboardDetail = z
  .object({
    iconUrl: z.string().optional(),
    kind: z.string().optional(),
    name: localizedStringBundle.optional(),
    scoreFormat: numberFormat.optional(),
    sortRank: z.number().int().optional(),
  })
  .strict();

const leaderboardBody = z
  .object({
    draft: leaderboardDetail.optional(),
    id: z.string().optional(),
    kind: z.string().optional(),
    published: leaderboardDetail.optional(),
    scoreMax: z.string().optional(),
    scoreMin: z.string().optional(),
    scoreOrder: z.enum(["SCORE_ORDER_UNSPECIFIED", "LARGER_IS_BETTER", "SMALLER_IS_BETTER"]).optional(),
    token: z.string().optional(),
  })
  .strict();

// ---- tools ---------------------------------------------------------------

/**
 * Every tool exposed by the MCP server, one per OpenAPI `(METHOD, path)` pair.
 */
export const MCP_TOOLS: readonly McpTool[] = [
  defineTool({
    name: "get_achievement_configuration",
    description: "Retrieves the metadata of the achievement configuration with the given ID.",
    method: "GET",
    path: "/games/v1configuration/achievements/{achievementId}",
    inputSchema: z.object({ achievementId, ...googleQuery }).strict(),
    handler: ({ achievementId: id, ...query }, client) => client.getAchievement(id, query),
  }),
  defineTool({
    name: "update_achievement_configuration",
    description: "Updates the metadata of the achievement configuration with the given ID.",
    method: "PUT",
    path: "/games/v1configuration/achievements/{achievementId}",
    inputSchema: z.object({ achievementId, body: achievementBody, ...googleQuery }).strict(),
    handler: ({ achievementId: id, body, ...query }, client) => client.updateAchievement(id, body, query),
  }),
  defineTool({
    name: "delete_achievement_configuration",
    description: "Deletes the achievement configuration with the given ID.",
    method: "DELETE",
    path: "/games/v1configuration/achievements/{achievementId}",
    inputSchema: z.object({ achievementId, ...googleQuery }).strict(),
    handler: async ({ achievementId: id, ...query }, client) => {
      await client.deleteAchievement(id, query);
      return { deleted: true, achievementId: id };
    },
  }),
  defineTool({
    name: "list_achievement_configurations",
    description: "Returns a list of the achievement configurations in this application.",
    method: "GET",
    path: "/games/v1configuration/applications/{applicationId}/achievements",
    inputSchema: z.object({ applicationId, ...listQuery }).strict(),
    handler: ({ applicationId: id, maxResults, pageToken, ...query }, client) =>
      client.listAchievements(id, { ...query, maxResults, pageToken }),
  }),
  defineTool({
    name: "insert_achievement_configuration",
    description: "Inserts a new achievement configuration in this application.",
    method: "POST",
    path: "/games/v1configuration/applications/{applicationId}/achievements",
    inputSchema: z.object({ applicationId, body: achievementBody, ...googleQuery }).strict(),
    handler: ({ applicationId: id, body, ...query }, client) => client.insertAchievement(id, body, query),
  }),
  defineTool({
    name: "list_leaderboard_configurations",
    description: "Returns a list of the leaderboard configurations in this application.",
    method: "GET",
    path: "/games/v1configuration/applications/{applicationId}/leaderboards",
    inputSchema: z.object({ applicationId, ...listQuery }).strict(),
    handler: ({ applicationId: id, maxResults, pageToken, ...query }, client) =>
      client.listLeaderboards(id, { ...query, maxResults, pageToken }),
  }),
  defineTool({
    name: "insert_leaderboard_configuration",
    description: "Inserts a new leaderboard configuration in this application.",
    method: "POST",
    path: "/games/v1configuration/applications/{applicationId}/leaderboards",
    inputSchema: z.object({ applicationId, body: leaderboardBody, ...googleQuery }).strict(),
    handler: ({ applicationId: id, body, ...query }, client) => client.insertLeaderboard(id, body, query),
  }),
  defineTool({
    name: "get_leaderboard_configuration",
    description: "Retrieves the metadata of the leaderboard configuration with the given ID.",
    method: "GET",
    path: "/games/v1configuration/leaderboards/{leaderboardId}",
    inputSchema: z.object({ leaderboardId, ...googleQuery }).strict(),
    handler: ({ leaderboardId: id, ...query }, client) => client.getLeaderboard(id, query),
  }),
  defineTool({
    name: "update_leaderboard_configuration",
    description: "Updates the metadata of the leaderboard configuration with the given ID.",
    method: "PUT",
    path: "/games/v1configuration/leaderboards/{leaderboardId}",
    inputSchema: z.object({ leaderboardId, body: leaderboardBody, ...googleQuery }).strict(),
    handler: ({ leaderboardId: id, body, ...query }, client) => client.updateLeaderboard(id, body, query),
  }),
  defineTool({
    name: "delete_leaderboard_configuration",
    description: "Deletes the leaderboard configuration with the given ID.",
    method: "DELETE",
    path: "/games/v1configuration/leaderboards/{leaderboardId}",
    inputSchema: z.object({ leaderboardId, ...googleQuery }).strict(),
    handler: async ({ leaderboardId: id, ...query }, client) => {
      await client.deleteLeaderboard(id, query);
      return { deleted: true, leaderboardId: id };
    },
  }),
];

/** Convenience map of tool name to tool definition. */
export const MCP_TOOLS_BY_NAME: ReadonlyMap<string, McpTool> = new Map(MCP_TOOLS.map((tool) => [tool.name, tool]));

/**
 * Invokes an MCP tool by name with untrusted arguments.
 * Throws when the tool is unknown or the arguments fail schema validation.
 */
export async function callMcpTool(
  name: string,
  args: unknown,
  client: GamesConfigurationClient
): Promise<unknown> {
  const tool = MCP_TOOLS_BY_NAME.get(name);
  if (!tool) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(args, client);
}
