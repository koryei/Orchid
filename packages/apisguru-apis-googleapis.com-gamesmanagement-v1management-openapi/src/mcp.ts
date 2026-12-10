import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type AchievementResetMultipleForAllRequest,
  type ClientOptions,
  type EventsResetMultipleForAllRequest,
  type ScoresResetMultipleForAllRequest,
} from "./client";

/** Text content block returned by an MCP tool handler. */
export interface McpTextContent {
  readonly type: "text";
  readonly text: string;
}

/** Result envelope returned by an MCP tool handler. */
export interface McpToolResult {
  readonly content: readonly McpTextContent[];
  readonly isError?: boolean;
}

/** A semantic MCP tool bound to one OpenAPI operation. */
export interface McpTool<Schema extends z.ZodTypeAny = z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: Schema;
  readonly handler: (input: unknown) => Promise<McpToolResult>;
}

/** Semantic MCP server exposing every operation of the Game Management API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-gamesmanagement-v1management-openapi";
const SERVER_VERSION = "0.0.1";

const googleQuerySchema = z
  .object({
    dollarXgafv: z.enum(["1", "2"]).optional().describe('V1 error format, "1" or "2"'),
    accessToken: z.string().min(1).optional().describe("OAuth access token"),
    alt: z.enum(["json", "media", "proto"]).optional().describe("Data format for the response"),
    callback: z.string().min(1).optional().describe("JSONP callback name"),
    fields: z.string().min(1).optional().describe("Partial response field selector"),
    key: z.string().min(1).optional().describe("API key for the project"),
    oauthToken: z.string().min(1).optional().describe("OAuth 2.0 token for the current user"),
    prettyPrint: z.boolean().optional().describe("Return an indented response"),
    quotaUser: z.string().max(40).optional().describe("Quota-tracking string, max 40 characters"),
    uploadProtocol: z.string().min(1).optional().describe("Upload protocol for media requests"),
    uploadType: z.string().min(1).optional().describe("Legacy upload protocol for media requests"),
  })
  .strict();

type QuerySchema = z.ZodOptional<typeof googleQuerySchema>;

function withQuery<Shape extends z.ZodRawShape>(shape: Shape): z.ZodObject<Shape & { query: QuerySchema }> {
  return z.object({ ...shape, query: googleQuerySchema.optional() }).strict() as z.ZodObject<
    Shape & { query: QuerySchema }
  >;
}

const emptySchema = withQuery({});

const achievementIdSchema = withQuery({
  achievementId: z.string().min(1).describe("The ID of the achievement used by this method"),
});

const eventIdSchema = withQuery({
  eventId: z.string().min(1).describe("The ID of the event"),
});

const leaderboardIdSchema = withQuery({
  leaderboardId: z.string().min(1).describe("The ID of the leaderboard"),
});

const hiddenListSchema = withQuery({
  applicationId: z.string().min(1).describe("The application ID from the Google Play developer console"),
  maxResults: z
    .number()
    .int()
    .min(1)
    .optional()
    .describe("Maximum number of player resources to return in the response, used for paging"),
  pageToken: z.string().min(1).optional().describe("The token returned by the previous request"),
});

const hidePlayerSchema = withQuery({
  applicationId: z.string().min(1).describe("The application ID from the Google Play developer console"),
  playerId: z.string().min(1).describe("A player ID; `me` may be used for the authenticated player"),
});

const achievementIdsBodySchema = withQuery({
  achievement_ids: z.array(z.string().min(1)).optional().describe("The IDs of achievements to reset"),
  kind: z.string().optional().describe("Resource type identifier"),
});

const eventIdsBodySchema = withQuery({
  event_ids: z.array(z.string().min(1)).optional().describe("The IDs of events to reset"),
  kind: z.string().optional().describe("Resource type identifier"),
});

const leaderboardIdsBodySchema = withQuery({
  leaderboard_ids: z.array(z.string().min(1)).optional().describe("The IDs of leaderboards to reset"),
  kind: z.string().optional().describe("Resource type identifier"),
});

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data ?? null);
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
}

async function run<Schema extends z.ZodTypeAny, Out>(
  schema: Schema,
  input: unknown,
  execute: (parsed: z.infer<Schema>) => Promise<Out>
): Promise<McpToolResult> {
  let parsed: z.infer<Schema>;
  try {
    parsed = schema.parse(input);
  } catch (error) {
    return errorResult(error);
  }
  try {
    return textResult(await execute(parsed));
  } catch (error) {
    return errorResult(error);
  }
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "achievements_reset_all",
      description:
        "Resets all achievements for the authenticated player of your application (whitelisted testers only).",
      method: "POST",
      path: "/games/v1management/achievements/reset",
      operationId: "gamesManagement.achievements.resetAll",
      inputSchema: emptySchema,
      handler: (input) =>
        run(emptySchema, input, async (parsed) => client.achievementsResetAll({ query: parsed.query })),
    },
    {
      name: "achievements_reset_all_for_all_players",
      description: "Resets all draft achievements for all players (developer console accounts only).",
      method: "POST",
      path: "/games/v1management/achievements/resetAllForAllPlayers",
      operationId: "gamesManagement.achievements.resetAllForAllPlayers",
      inputSchema: emptySchema,
      handler: (input) =>
        run(emptySchema, input, async (parsed): Promise<void> => {
          await client.achievementsResetAllForAllPlayers({ query: parsed.query });
          return undefined;
        }),
    },
    {
      name: "achievements_reset_multiple_for_all_players",
      description: "Resets the given achievement IDs for all players; only draft achievements may be reset.",
      method: "POST",
      path: "/games/v1management/achievements/resetMultipleForAllPlayers",
      operationId: "gamesManagement.achievements.resetMultipleForAllPlayers",
      inputSchema: achievementIdsBodySchema,
      handler: (input) =>
        run(achievementIdsBodySchema, input, async (parsed): Promise<void> => {
          const body: AchievementResetMultipleForAllRequest = {
            achievement_ids: parsed.achievement_ids,
            kind: parsed.kind,
          };
          await client.achievementsResetMultipleForAllPlayers(body, { query: parsed.query });
          return undefined;
        }),
    },
    {
      name: "achievements_reset",
      description: "Resets one achievement for the authenticated player (whitelisted testers only).",
      method: "POST",
      path: "/games/v1management/achievements/{achievementId}/reset",
      operationId: "gamesManagement.achievements.reset",
      inputSchema: achievementIdSchema,
      handler: (input) =>
        run(achievementIdSchema, input, async (parsed) =>
          client.achievementsReset(parsed.achievementId, { query: parsed.query })
        ),
    },
    {
      name: "achievements_reset_for_all_players",
      description: "Resets one achievement for all players; only draft achievements may be reset.",
      method: "POST",
      path: "/games/v1management/achievements/{achievementId}/resetForAllPlayers",
      operationId: "gamesManagement.achievements.resetForAllPlayers",
      inputSchema: achievementIdSchema,
      handler: (input) =>
        run(achievementIdSchema, input, async (parsed): Promise<void> => {
          await client.achievementsResetForAllPlayers(parsed.achievementId, { query: parsed.query });
          return undefined;
        }),
    },
    {
      name: "applications_list_hidden_players",
      description: "Lists the players hidden from the given application (developer console accounts only).",
      method: "GET",
      path: "/games/v1management/applications/{applicationId}/players/hidden",
      operationId: "gamesManagement.applications.listHidden",
      inputSchema: hiddenListSchema,
      handler: (input) =>
        run(hiddenListSchema, input, async (parsed) =>
          client.listHiddenPlayers(
            parsed.applicationId,
            { maxResults: parsed.maxResults, pageToken: parsed.pageToken },
            { query: parsed.query }
          )
        ),
    },
    {
      name: "players_unhide",
      description: "Unhides a player's leaderboard scores from the given application.",
      method: "DELETE",
      path: "/games/v1management/applications/{applicationId}/players/hidden/{playerId}",
      operationId: "gamesManagement.players.unhide",
      inputSchema: hidePlayerSchema,
      handler: (input) =>
        run(hidePlayerSchema, input, async (parsed): Promise<void> => {
          await client.unhidePlayer(parsed.applicationId, parsed.playerId, { query: parsed.query });
          return undefined;
        }),
    },
    {
      name: "players_hide",
      description: "Hides a player's leaderboard scores from the given application.",
      method: "POST",
      path: "/games/v1management/applications/{applicationId}/players/hidden/{playerId}",
      operationId: "gamesManagement.players.hide",
      inputSchema: hidePlayerSchema,
      handler: (input) =>
        run(hidePlayerSchema, input, async (parsed): Promise<void> => {
          await client.hidePlayer(parsed.applicationId, parsed.playerId, { query: parsed.query });
          return undefined;
        }),
    },
    {
      name: "events_reset_all",
      description: "Resets player progress on all events for the authenticated player.",
      method: "POST",
      path: "/games/v1management/events/reset",
      operationId: "gamesManagement.events.resetAll",
      inputSchema: emptySchema,
      handler: (input) =>
        run(emptySchema, input, async (parsed): Promise<void> => {
          await client.eventsResetAll({ query: parsed.query });
          return undefined;
        }),
    },
    {
      name: "events_reset_all_for_all_players",
      description: "Resets all draft events for all players.",
      method: "POST",
      path: "/games/v1management/events/resetAllForAllPlayers",
      operationId: "gamesManagement.events.resetAllForAllPlayers",
      inputSchema: emptySchema,
      handler: (input) =>
        run(emptySchema, input, async (parsed): Promise<void> => {
          await client.eventsResetAllForAllPlayers({ query: parsed.query });
          return undefined;
        }),
    },
    {
      name: "events_reset_multiple_for_all_players",
      description: "Resets the given event IDs for all players; only draft events may be reset.",
      method: "POST",
      path: "/games/v1management/events/resetMultipleForAllPlayers",
      operationId: "gamesManagement.events.resetMultipleForAllPlayers",
      inputSchema: eventIdsBodySchema,
      handler: (input) =>
        run(eventIdsBodySchema, input, async (parsed): Promise<void> => {
          const body: EventsResetMultipleForAllRequest = { event_ids: parsed.event_ids, kind: parsed.kind };
          await client.eventsResetMultipleForAllPlayers(body, { query: parsed.query });
          return undefined;
        }),
    },
    {
      name: "events_reset",
      description: "Resets player progress on one event for the authenticated player.",
      method: "POST",
      path: "/games/v1management/events/{eventId}/reset",
      operationId: "gamesManagement.events.reset",
      inputSchema: eventIdSchema,
      handler: (input) =>
        run(eventIdSchema, input, async (parsed): Promise<void> => {
          await client.eventsReset(parsed.eventId, { query: parsed.query });
          return undefined;
        }),
    },
    {
      name: "events_reset_for_all_players",
      description: "Resets one event for all players; only draft events may be reset.",
      method: "POST",
      path: "/games/v1management/events/{eventId}/resetForAllPlayers",
      operationId: "gamesManagement.events.resetForAllPlayers",
      inputSchema: eventIdSchema,
      handler: (input) =>
        run(eventIdSchema, input, async (parsed): Promise<void> => {
          await client.eventsResetForAllPlayers(parsed.eventId, { query: parsed.query });
          return undefined;
        }),
    },
    {
      name: "scores_reset",
      description: "Resets scores on one leaderboard for the authenticated player.",
      method: "POST",
      path: "/games/v1management/leaderboards/{leaderboardId}/scores/reset",
      operationId: "gamesManagement.scores.reset",
      inputSchema: leaderboardIdSchema,
      handler: (input) =>
        run(leaderboardIdSchema, input, async (parsed) =>
          client.scoresReset(parsed.leaderboardId, { query: parsed.query })
        ),
    },
    {
      name: "scores_reset_for_all_players",
      description: "Resets scores on one leaderboard for all players; only draft leaderboards may be reset.",
      method: "POST",
      path: "/games/v1management/leaderboards/{leaderboardId}/scores/resetForAllPlayers",
      operationId: "gamesManagement.scores.resetForAllPlayers",
      inputSchema: leaderboardIdSchema,
      handler: (input) =>
        run(leaderboardIdSchema, input, async (parsed): Promise<void> => {
          await client.scoresResetForAllPlayers(parsed.leaderboardId, { query: parsed.query });
          return undefined;
        }),
    },
    {
      name: "scores_reset_all",
      description: "Resets all scores for all leaderboards for the authenticated players.",
      method: "POST",
      path: "/games/v1management/scores/reset",
      operationId: "gamesManagement.scores.resetAll",
      inputSchema: emptySchema,
      handler: (input) => run(emptySchema, input, async (parsed) => client.scoresResetAll({ query: parsed.query })),
    },
    {
      name: "scores_reset_all_for_all_players",
      description: "Resets all draft leaderboards for all players.",
      method: "POST",
      path: "/games/v1management/scores/resetAllForAllPlayers",
      operationId: "gamesManagement.scores.resetAllForAllPlayers",
      inputSchema: emptySchema,
      handler: (input) =>
        run(emptySchema, input, async (parsed): Promise<void> => {
          await client.scoresResetAllForAllPlayers({ query: parsed.query });
          return undefined;
        }),
    },
    {
      name: "scores_reset_multiple_for_all_players",
      description: "Resets the given leaderboard IDs for all players; only draft leaderboards may be reset.",
      method: "POST",
      path: "/games/v1management/scores/resetMultipleForAllPlayers",
      operationId: "gamesManagement.scores.resetMultipleForAllPlayers",
      inputSchema: leaderboardIdsBodySchema,
      handler: (input) =>
        run(leaderboardIdsBodySchema, input, async (parsed): Promise<void> => {
          const body: ScoresResetMultipleForAllRequest = {
            leaderboard_ids: parsed.leaderboard_ids,
            kind: parsed.kind,
          };
          await client.scoresResetMultipleForAllPlayers(body, { query: parsed.query });
          return undefined;
        }),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: OrchidClient): McpServer {
  const tools = createMcpTools(client);
  return {
    name: SERVER_NAME,
    version: SERVER_VERSION,
    tools,
    listTools: () =>
      tools.map((tool) => ({
        name: tool.name,
        description: tool.description,
        inputSchema: tool.inputSchema,
      })),
    callTool: async (name, input) => {
      const tool = tools.find((entry) => entry.name === name);
      if (!tool) {
        return { content: [{ type: "text", text: `Unknown tool: ${name}` }], isError: true };
      }
      return tool.handler(input);
    },
  };
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new OrchidClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OrchidClient());

export type { ClientOptions };
