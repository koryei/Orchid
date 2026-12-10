import { z } from "zod";
import { ApiError, OrchidClient, type ClientOptions } from "./client";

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

/** Semantic MCP server exposing every operation of the NHL v3 Stats API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-sportsdata.io-nhl-v3-stats-1.0-openapi";
const SERVER_VERSION = "1.0";

const formatSchema = z
  .enum(["XML", "JSON"])
  .optional()
  .describe("Desired response format. Valid entries are XML or JSON (default JSON).");

const dateSchema = z
  .string()
  .min(1)
  .describe("The date of the game(s), e.g. 2017-OCT-31 or 2018-FEB-15.");

const seasonSchema = z
  .string()
  .min(1)
  .describe("Year of the season, optionally with a season type, e.g. 2018, 2018PRE, 2018POST.");

const playerIdSchema = z.string().min(1).describe("Unique FantasyData player id, e.g. 30000007.");

const teamSchema = z
  .string()
  .min(1)
  .describe("Team abbreviation as used by the NHL data feed, e.g. SF.");

const numberOfGamesSchema = z
  .string()
  .min(1)
  .describe("How many games to return, e.g. all, 10, 25.");

const minutesSchema = z
  .string()
  .min(1)
  .describe("Only return statistics changed in the last X minutes. Valid entries are 1 or 2.");

const gameIdSchema = z.string().min(1).describe("The GameID of an NHL game, e.g. 14620.");

const teamIdSchema = z.string().min(1).describe("Unique id of the team, e.g. 8.");

const formatOnlySchema = z.object({ format: formatSchema }).strict();

const dateOnlySchema = z.object({ format: formatSchema, date: dateSchema }).strict();

const seasonOnlySchema = z.object({ format: formatSchema, season: seasonSchema }).strict();

const playerOnlySchema = z.object({ format: formatSchema, playerid: playerIdSchema }).strict();

const teamOnlySchema = z.object({ format: formatSchema, team: teamSchema }).strict();

const seasonPlayerSchema = z
  .object({ format: formatSchema, season: seasonSchema, playerid: playerIdSchema })
  .strict();

const seasonTeamSchema = z
  .object({ format: formatSchema, season: seasonSchema, team: teamSchema })
  .strict();

const seasonTeamIdGamesSchema = z
  .object({
    format: formatSchema,
    season: seasonSchema,
    teamid: teamIdSchema,
    numberofgames: numberOfGamesSchema,
  })
  .strict();

const seasonPlayerGamesSchema = z
  .object({
    format: formatSchema,
    season: seasonSchema,
    playerid: playerIdSchema,
    numberofgames: numberOfGamesSchema,
  })
  .strict();

const datePlayerSchema = z
  .object({ format: formatSchema, date: dateSchema, playerid: playerIdSchema })
  .strict();

const dateMinutesSchema = z
  .object({ format: formatSchema, date: dateSchema, minutes: minutesSchema })
  .strict();

const gameOnlySchema = z.object({ format: formatSchema, gameid: gameIdSchema }).strict();

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data);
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

interface ToolDefinition<Schema extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly operationId: string;
  readonly path: string;
  readonly inputSchema: Schema;
  readonly execute: (input: z.infer<Schema>) => Promise<unknown>;
}

function makeTool<Schema extends z.ZodTypeAny>(def: ToolDefinition<Schema>): McpTool<Schema> {
  return {
    name: def.name,
    description: def.description,
    method: "GET",
    path: def.path,
    operationId: def.operationId,
    inputSchema: def.inputSchema,
    handler: async (input: unknown): Promise<McpToolResult> => {
      const parsed = def.inputSchema.safeParse(input);
      if (!parsed.success) {
        return {
          content: [{ type: "text", text: parsed.error.issues.map((issue) => issue.message).join("; ") }],
          isError: true,
        };
      }
      try {
        return textResult(await def.execute(parsed.data));
      } catch (error) {
        return errorResult(error);
      }
    },
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    makeTool({
      name: "teams_all",
      description: "Teams (All) from GET /{format}/AllTeams: every active and historical NHL team.",
      operationId: "TeamsAll",
      path: "/{format}/AllTeams",
      inputSchema: formatOnlySchema,
      execute: (input) => client.teamsAll(input.format),
    }),
    makeTool({
      name: "are_games_in_progress",
      description:
        "Are Games In Progress from GET /{format}/AreAnyGamesInProgress: true when at least one game is being played.",
      operationId: "AreGamesInProgress",
      path: "/{format}/AreAnyGamesInProgress",
      inputSchema: formatOnlySchema,
      execute: (input) => client.areGamesInProgress(input.format),
    }),
    makeTool({
      name: "box_score",
      description: "Box Score from GET /{format}/BoxScore/{gameid}: full box score for one NHL game.",
      operationId: "BoxScore",
      path: "/{format}/BoxScore/{gameid}",
      inputSchema: gameOnlySchema,
      execute: (input) => client.boxScore(input.gameid, input.format),
    }),
    makeTool({
      name: "box_scores_by_date",
      description: "Box Scores by Date from GET /{format}/BoxScores/{date}: box scores for every game on a date.",
      operationId: "BoxScoresByDate",
      path: "/{format}/BoxScores/{date}",
      inputSchema: dateOnlySchema,
      execute: (input) => client.boxScoresByDate(input.date, input.format),
    }),
    makeTool({
      name: "box_scores_by_date_delta",
      description:
        "Box Scores by Date Delta from GET /{format}/BoxScoresDelta/{date}/{minutes}: only statistics changed in the last X minutes.",
      operationId: "BoxScoresByDateDelta",
      path: "/{format}/BoxScoresDelta/{date}/{minutes}",
      inputSchema: dateMinutesSchema,
      execute: (input) => client.boxScoresByDateDelta(input.date, input.minutes, input.format),
    }),
    makeTool({
      name: "current_season",
      description: "Current Season from GET /{format}/CurrentSeason: the season currently being played.",
      operationId: "CurrentSeason",
      path: "/{format}/CurrentSeason",
      inputSchema: formatOnlySchema,
      execute: (input) => client.currentSeason(input.format),
    }),
    makeTool({
      name: "dfs_slates_by_date",
      description: "DFS Slates by Date from GET /{format}/DfsSlatesByDate/{date}: daily fantasy slates for a date.",
      operationId: "DfsSlatesByDate",
      path: "/{format}/DfsSlatesByDate/{date}",
      inputSchema: dateOnlySchema,
      execute: (input) => client.dfsSlatesByDate(input.date, input.format),
    }),
    makeTool({
      name: "free_agents",
      description: "Player Details by Free Agent from GET /{format}/FreeAgents: free agent player profiles.",
      operationId: "PlayerDetailsByFreeAgent",
      path: "/{format}/FreeAgents",
      inputSchema: formatOnlySchema,
      execute: (input) => client.freeAgents(input.format),
    }),
    makeTool({
      name: "schedules",
      description: "Schedules from GET /{format}/Games/{season}: every game of a season.",
      operationId: "Schedules",
      path: "/{format}/Games/{season}",
      inputSchema: seasonOnlySchema,
      execute: (input) => client.schedules(input.season, input.format),
    }),
    makeTool({
      name: "games_by_date",
      description: "Games by Date from GET /{format}/GamesByDate/{date}: games played on a date.",
      operationId: "GamesByDate",
      path: "/{format}/GamesByDate/{date}",
      inputSchema: dateOnlySchema,
      execute: (input) => client.gamesByDate(input.date, input.format),
    }),
    makeTool({
      name: "line_combinations_by_season",
      description:
        "Line Combinations by Season from GET /{format}/LinesBySeason/{season}: even-strength and power-play lines.",
      operationId: "LineCombinationsBySeason",
      path: "/{format}/LinesBySeason/{season}",
      inputSchema: seasonOnlySchema,
      execute: (input) => client.lineCombinationsBySeason(input.season, input.format),
    }),
    makeTool({
      name: "news",
      description: "News from GET /{format}/News: the latest NHL news items.",
      operationId: "News",
      path: "/{format}/News",
      inputSchema: formatOnlySchema,
      execute: (input) => client.news(input.format),
    }),
    makeTool({
      name: "news_by_date",
      description: "News by Date from GET /{format}/NewsByDate/{date}: news published on a date.",
      operationId: "NewsByDate",
      path: "/{format}/NewsByDate/{date}",
      inputSchema: dateOnlySchema,
      execute: (input) => client.newsByDate(input.date, input.format),
    }),
    makeTool({
      name: "news_by_player",
      description: "News by Player from GET /{format}/NewsByPlayerID/{playerid}: news for one player.",
      operationId: "NewsByPlayer",
      path: "/{format}/NewsByPlayerID/{playerid}",
      inputSchema: playerOnlySchema,
      execute: (input) => client.newsByPlayer(input.playerid, input.format),
    }),
    makeTool({
      name: "player_details_by_player",
      description: "Player Details by Player from GET /{format}/Player/{playerid}: one player profile.",
      operationId: "PlayerDetailsByPlayer",
      path: "/{format}/Player/{playerid}",
      inputSchema: playerOnlySchema,
      execute: (input) => client.playerDetailsByPlayer(input.playerid, input.format),
    }),
    makeTool({
      name: "player_game_stats_by_date",
      description:
        "Player Game Stats by Date from GET /{format}/PlayerGameStatsByDate/{date}: every player's game statistics for a date.",
      operationId: "PlayerGameStatsByDate",
      path: "/{format}/PlayerGameStatsByDate/{date}",
      inputSchema: dateOnlySchema,
      execute: (input) => client.playerGameStatsByDate(input.date, input.format),
    }),
    makeTool({
      name: "player_game_stats_by_player",
      description:
        "Player Game Stats by Player from GET /{format}/PlayerGameStatsByPlayer/{date}/{playerid}: one player's game statistics.",
      operationId: "PlayerGameStatsByPlayer",
      path: "/{format}/PlayerGameStatsByPlayer/{date}/{playerid}",
      inputSchema: datePlayerSchema,
      execute: (input) => client.playerGameStatsByPlayer(input.date, input.playerid, input.format),
    }),
    makeTool({
      name: "player_game_logs_by_season",
      description:
        "Player Game Logs By Season from GET /{format}/PlayerGameStatsBySeason/{season}/{playerid}/{numberofgames}: a player's game log.",
      operationId: "PlayerGameLogsBySeason",
      path: "/{format}/PlayerGameStatsBySeason/{season}/{playerid}/{numberofgames}",
      inputSchema: seasonPlayerGamesSchema,
      execute: (input) =>
        client.playerGameLogsBySeason(input.season, input.playerid, input.numberofgames, input.format),
    }),
    makeTool({
      name: "player_season_stats",
      description:
        "Player Season Stats from GET /{format}/PlayerSeasonStats/{season}: aggregated player statistics for a season.",
      operationId: "PlayerSeasonStats",
      path: "/{format}/PlayerSeasonStats/{season}",
      inputSchema: seasonOnlySchema,
      execute: (input) => client.playerSeasonStats(input.season, input.format),
    }),
    makeTool({
      name: "player_season_stats_by_player",
      description:
        "Player Season Stats By Player from GET /{format}/PlayerSeasonStatsByPlayer/{season}/{playerid}: one player's season aggregate.",
      operationId: "PlayerSeasonStatsByPlayer",
      path: "/{format}/PlayerSeasonStatsByPlayer/{season}/{playerid}",
      inputSchema: seasonPlayerSchema,
      execute: (input) => client.playerSeasonStatsByPlayer(input.season, input.playerid, input.format),
    }),
    makeTool({
      name: "player_season_stats_by_team",
      description:
        "Player Season Stats by Team from GET /{format}/PlayerSeasonStatsByTeam/{season}/{team}: season aggregates for a team.",
      operationId: "PlayerSeasonStatsByTeam",
      path: "/{format}/PlayerSeasonStatsByTeam/{season}/{team}",
      inputSchema: seasonTeamSchema,
      execute: (input) => client.playerSeasonStatsByTeam(input.season, input.team, input.format),
    }),
    makeTool({
      name: "player_details_by_active",
      description: "Player Details by Active from GET /{format}/Players: every active player.",
      operationId: "PlayerDetailsByActive",
      path: "/{format}/Players",
      inputSchema: formatOnlySchema,
      execute: (input) => client.players(input.format),
    }),
    makeTool({
      name: "players_by_team",
      description: "Players by Team from GET /{format}/Players/{team}: active players of one team.",
      operationId: "PlayersByTeam",
      path: "/{format}/Players/{team}",
      inputSchema: teamOnlySchema,
      execute: (input) => client.playersByTeam(input.team, input.format),
    }),
    makeTool({
      name: "stadiums",
      description: "Stadiums from GET /{format}/Stadiums: every NHL stadium with location and capacity.",
      operationId: "Stadiums",
      path: "/{format}/Stadiums",
      inputSchema: formatOnlySchema,
      execute: (input) => client.stadiums(input.format),
    }),
    makeTool({
      name: "standings",
      description: "Standings from GET /{format}/Standings/{season}: conference and division standings.",
      operationId: "Standings",
      path: "/{format}/Standings/{season}",
      inputSchema: seasonOnlySchema,
      execute: (input) => client.standings(input.season, input.format),
    }),
    makeTool({
      name: "team_game_stats_by_date",
      description:
        "Team Game Stats by Date from GET /{format}/TeamGameStatsByDate/{date}: team statistics for the games of a date.",
      operationId: "TeamGameStatsByDate",
      path: "/{format}/TeamGameStatsByDate/{date}",
      inputSchema: dateOnlySchema,
      execute: (input) => client.teamGameStatsByDate(input.date, input.format),
    }),
    makeTool({
      name: "team_game_logs_by_season",
      description:
        "Team Game Logs By Season from GET /{format}/TeamGameStatsBySeason/{season}/{teamid}/{numberofgames}: game by game team statistics.",
      operationId: "TeamGameLogsBySeason",
      path: "/{format}/TeamGameStatsBySeason/{season}/{teamid}/{numberofgames}",
      inputSchema: seasonTeamIdGamesSchema,
      execute: (input) =>
        client.teamGameLogsBySeason(input.season, input.teamid, input.numberofgames, input.format),
    }),
    makeTool({
      name: "team_season_stats",
      description: "Team Season Stats from GET /{format}/TeamSeasonStats/{season}: aggregated team statistics.",
      operationId: "TeamSeasonStats",
      path: "/{format}/TeamSeasonStats/{season}",
      inputSchema: seasonOnlySchema,
      execute: (input) => client.teamSeasonStats(input.season, input.format),
    }),
    makeTool({
      name: "team_stats_allowed_by_position",
      description:
        "Team Stats Allowed by Position from GET /{format}/TeamStatsAllowedByPosition/{season}: statistics allowed per position.",
      operationId: "TeamStatsAllowedByPosition",
      path: "/{format}/TeamStatsAllowedByPosition/{season}",
      inputSchema: seasonOnlySchema,
      execute: (input) => client.teamStatsAllowedByPosition(input.season, input.format),
    }),
    makeTool({
      name: "teams_active",
      description: "Teams (Active) from GET /{format}/teams: only currently active NHL teams.",
      operationId: "TeamsActive",
      path: "/{format}/teams",
      inputSchema: formatOnlySchema,
      execute: (input) => client.teamsActive(input.format),
    }),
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
