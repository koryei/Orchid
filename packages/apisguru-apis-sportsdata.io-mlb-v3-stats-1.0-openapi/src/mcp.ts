import { z } from "zod";
import { ApiError, MlbStatsClient, type ClientOptions, type PathValue } from "./client";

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

/** Semantic MCP server exposing every operation of the MLB v3 Stats API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-sportsdata.io-mlb-v3-stats-1.0-openapi";
const SERVER_VERSION = "1.0";

const formatSchema = z
  .enum(["JSON", "XML"])
  .default("JSON")
  .describe("Desired response format: JSON (default) or XML.");

const dateSchema = z
  .string()
  .min(1)
  .max(32)
  .regex(/^[0-9A-Za-z-]+$/, "date must look like 2017-JUL-31")
  .describe("Date of the games or news, e.g. 2017-JUL-31 or 2017-SEP-01.");

const numericIdSchema = (label: string, example: string): z.ZodString =>
  z
    .string()
    .regex(/^\d+$/, `${label} must be numeric`)
    .describe(`Unique FantasyData ${label} (example: ${example}).`);

const gameIdSchema = numericIdSchema("GameID", "14620");
const playerIdSchema = numericIdSchema("PlayerID", "10000031");
const teamIdSchema = numericIdSchema("TeamID", "12");

const minutesSchema = z
  .string()
  .regex(/^(\d+|all)$/, "minutes must be a number or 'all'")
  .describe("Only return statistics changed in the last X minutes: 1, 2, ... or all.");

const seasonSchema = z
  .string()
  .regex(/^[0-9A-Za-z]+$/, "season must be alphanumeric")
  .describe("Season year with optional season type, e.g. 2018, 2018PRE, 2018POST, 2019STAR.");

const numberOfGamesSchema = z
  .string()
  .regex(/^(\d+|all)$/, "numberofgames must be a number or 'all'")
  .describe("How many games to return: all, 10, 25, ...");

const splitSchema = z
  .enum(["L", "R", "S"])
  .describe("Stat split: L (vs left-handed), R (vs right-handed) or S (switch).");

const teamSchema = z
  .string()
  .min(1)
  .max(8)
  .regex(/^[A-Za-z0-9]+$/, "team must be a team abbreviation")
  .describe("Team abbreviation, e.g. SF or NYY.");

const PARAM_SCHEMAS: Record<string, z.ZodTypeAny> = {
  format: formatSchema,
  date: dateSchema,
  gameid: gameIdSchema,
  minutes: minutesSchema,
  season: seasonSchema,
  playerid: playerIdSchema,
  hitterid: playerIdSchema,
  pitcherid: playerIdSchema,
  numberofgames: numberOfGamesSchema,
  split: splitSchema,
  team: teamSchema,
  teamid: teamIdSchema,
};

/** Path parameter names declared by a path template, in declaration order. */
function templateParams(path: string): string[] {
  return [...path.matchAll(/\{([^}]+)\}/g)].map((match) => String(match[1]));
}

/** Strict Zod schema requiring exactly the parameters of a path template. */
function schemaFor(path: string): z.ZodObject<Record<string, z.ZodTypeAny>> {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const name of templateParams(path)) {
    const field = PARAM_SCHEMAS[name];
    if (!field) {
      throw new Error(`No schema registered for path parameter ${name}`);
    }
    shape[name] = field;
  }
  return z.object(shape).strict();
}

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

function toParams(parsed: Record<string, unknown>): Record<string, PathValue> {
  const out: Record<string, PathValue> = {};
  for (const [key, value] of Object.entries(parsed)) {
    if (typeof value === "string" || typeof value === "number") {
      out[key] = value;
    }
  }
  return out;
}

/** Declarative description of one endpoint-backed tool. */
interface ToolDefinition {
  readonly name: string;
  readonly description: string;
  readonly path: string;
  readonly operationId: string;
}

const DEFINITIONS: readonly ToolDefinition[] = [
  { name: "teams_all", description: "List every MLB team (all leagues and divisions).", path: "/{format}/AllTeams", operationId: "TeamsAll" },
  { name: "are_games_in_progress", description: "True when at least one MLB game is being played right now.", path: "/{format}/AreAnyGamesInProgress", operationId: "AreGamesInProgress" },
  { name: "box_score", description: "Full box score (innings, player games, team games) for one game.", path: "/{format}/BoxScore/{gameid}", operationId: "BoxScore" },
  { name: "box_scores_by_date", description: "Box scores of every game played on a date.", path: "/{format}/BoxScores/{date}", operationId: "BoxScoresByDate" },
  { name: "box_scores_by_date_delta", description: "Box scores with statistics changed in the last X minutes.", path: "/{format}/BoxScoresDelta/{date}/{minutes}", operationId: "BoxScoresByDateDelta" },
  { name: "current_season", description: "Current season descriptor with API season and start dates.", path: "/{format}/CurrentSeason", operationId: "CurrentSeason" },
  { name: "dfs_slates_by_date", description: "Daily fantasy sports slates and players for a date.", path: "/{format}/DfsSlatesByDate/{date}", operationId: "DfsSlatesByDate" },
  { name: "free_agents", description: "Player details for every free agent.", path: "/{format}/FreeAgents", operationId: "PlayerDetailsByFreeAgents" },
  { name: "schedules", description: "All games of a season (regular, preseason, postseason, all-star).", path: "/{format}/Games/{season}", operationId: "Schedules" },
  { name: "games_by_date", description: "Games scheduled or played on a date.", path: "/{format}/GamesByDate/{date}", operationId: "GamesByDate" },
  { name: "batter_vs_pitcher_stats", description: "Historical stats of a hitter against a specific pitcher.", path: "/{format}/HitterVsPitcher/{hitterid}/{pitcherid}", operationId: "BatterVsPitcherStats" },
  { name: "news", description: "Latest MLB news items.", path: "/{format}/News", operationId: "News" },
  { name: "news_by_date", description: "MLB news items published on a date.", path: "/{format}/NewsByDate/{date}", operationId: "NewsByDate" },
  { name: "news_by_player", description: "News items mentioning a specific player.", path: "/{format}/NewsByPlayerID/{playerid}", operationId: "NewsByPlayer" },
  { name: "player_by_id", description: "Profile of a single player by FantasyData PlayerID.", path: "/{format}/Player/{playerid}", operationId: "PlayerDetailsByPlayer" },
  { name: "player_game_stats_by_date", description: "Player game statistics for every game on a date.", path: "/{format}/PlayerGameStatsByDate/{date}", operationId: "PlayerGameStatsByDate" },
  { name: "player_game_stats_by_player", description: "Game statistics of one player on a date.", path: "/{format}/PlayerGameStatsByPlayer/{date}/{playerid}", operationId: "PlayerGameStatsByPlayer" },
  { name: "player_game_logs_by_season", description: "Game-by-game log of a player for a season.", path: "/{format}/PlayerGameStatsBySeason/{season}/{playerid}/{numberofgames}", operationId: "PlayerGameLogsBySeason" },
  { name: "player_season_away_stats", description: "Player season statistics accumulated in away games.", path: "/{format}/PlayerSeasonAwayStats/{season}", operationId: "PlayerSeasonAwayStats" },
  { name: "player_season_home_stats", description: "Player season statistics accumulated in home games.", path: "/{format}/PlayerSeasonHomeStats/{season}", operationId: "PlayerSeasonHomeStats" },
  { name: "player_season_split_stats", description: "Player season statistics split by opposing handedness.", path: "/{format}/PlayerSeasonSplitStats/{season}/{split}", operationId: "PlayerSeasonSplitStats" },
  { name: "player_season_stats", description: "Season statistics for every player.", path: "/{format}/PlayerSeasonStats/{season}", operationId: "PlayerSeasonStats" },
  { name: "player_season_stats_by_player", description: "Season statistics for one player.", path: "/{format}/PlayerSeasonStatsByPlayer/{season}/{playerid}", operationId: "PlayerSeasonStatsByPlayer" },
  { name: "player_season_stats_by_team", description: "Season statistics for every player of a team.", path: "/{format}/PlayerSeasonStatsByTeam/{season}/{team}", operationId: "PlayerSeasonStatsByTeam" },
  { name: "player_season_stats_split_by_team", description: "Player season statistics split by team.", path: "/{format}/PlayerSeasonStatsSplitByTeam/{season}", operationId: "PlayerSeasonStatsSplitByTeam" },
  { name: "players", description: "Details of every active player.", path: "/{format}/Players", operationId: "PlayerDetailsByActive" },
  { name: "players_by_team", description: "Active players of one team.", path: "/{format}/Players/{team}", operationId: "PlayersByTeam" },
  { name: "stadiums", description: "Every MLB stadium with capacity and dimensions.", path: "/{format}/Stadiums", operationId: "Stadiums" },
  { name: "standings", description: "Division and league standings for a season.", path: "/{format}/Standings/{season}", operationId: "Standings" },
  { name: "team_game_stats_by_date", description: "Team game statistics for every game on a date.", path: "/{format}/TeamGameStatsByDate/{date}", operationId: "TeamGameStatsByDate" },
  { name: "team_game_logs_by_season", description: "Game-by-game log of total team statistics for a season.", path: "/{format}/TeamGameStatsBySeason/{season}/{teamid}/{numberofgames}", operationId: "TeamGameLogsBySeason" },
  { name: "team_hitters_vs_pitcher", description: "Team hitters against the starting pitcher of a game.", path: "/{format}/TeamHittersVsPitcher/{gameid}/{team}", operationId: "TeamHittingVsStartingPitcher" },
  { name: "team_season_stats", description: "Aggregated team statistics for a season.", path: "/{format}/TeamSeasonStats/{season}", operationId: "TeamSeasonStats" },
  { name: "teams", description: "Active MLB teams only.", path: "/{format}/teams", operationId: "TeamsActive" },
];

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: MlbStatsClient): readonly McpTool[] {
  return DEFINITIONS.map((definition): McpTool => {
    const inputSchema = schemaFor(definition.path);
    return {
      name: definition.name,
      description: definition.description,
      method: "GET",
      path: definition.path,
      operationId: definition.operationId,
      inputSchema,
      handler: async (input: unknown): Promise<McpToolResult> => {
        let parsed: Record<string, unknown>;
        try {
          parsed = inputSchema.parse(input);
        } catch (error) {
          return errorResult(error);
        }
        try {
          return textResult(await client.request<unknown>(definition.path, toParams(parsed)));
        } catch (error) {
          return errorResult(error);
        }
      },
    };
  });
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: MlbStatsClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new MlbStatsClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new MlbStatsClient());

export type { ClientOptions };
