import { z } from "zod";
import { ApiError, NbaStatsClient, type Format, type JsonValue } from "./client";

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

/** Semantic MCP server exposing every operation of the NBA v3 Stats API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

/** Arguments passed to an endpoint invoker after validation. */
type Args = Record<string, string>;

/** Invoker of one endpoint against a concrete SDK client. */
type Invoke = (client: NbaStatsClient, args: Args, format: Format) => Promise<JsonValue>;

/** Static description of one MCP tool. */
interface EndpointDef {
  readonly name: string;
  readonly description: string;
  readonly operationId: string;
  readonly path: string;
  readonly params: readonly string[];
  readonly invoke: Invoke;
}

const SERVER_NAME = "apisguru-apis-sportsdata.io-nba-v3-stats-1.0-openapi";
const SERVER_VERSION = "1.0";

const formatSchema = z
  .enum(["JSON", "XML"])
  .optional()
  .describe("Desired response format, defaults to JSON");

const paramSchema = z
  .string()
  .min(1)
  .max(200)
  .refine((value) => !/\.\.[/\\]?|[/\\\r\n\0]/.test(value), "must not contain path separators or traversal")
  .describe("Path parameter value");

function arg(args: Args, key: string): string {
  const value = args[key];
  if (value === undefined) {
    throw new Error(`Missing argument: ${key}`);
  }
  return value;
}

const ENDPOINTS: readonly EndpointDef[] = [
  {
    name: "all_stars",
    description: "List the All-Star selections of a season (GET /{format}/AllStars/{season}).",
    operationId: "AllStars",
    path: "/{format}/AllStars/{season}",
    params: ["season"],
    invoke: (c, a, f) => c.allStars(arg(a, "season"), f),
  },
  {
    name: "teams_all",
    description: "List every NBA team, active or historical (GET /{format}/AllTeams).",
    operationId: "TeamsAll",
    path: "/{format}/AllTeams",
    params: [],
    invoke: (c, _a, f) => c.teamsAll(f),
  },
  {
    name: "are_games_in_progress",
    description:
      "Return true when at least one game is being played right now (GET /{format}/AreAnyGamesInProgress).",
    operationId: "AreGamesInProgress",
    path: "/{format}/AreAnyGamesInProgress",
    params: [],
    invoke: (c, _a, f) => c.areGamesInProgress(f),
  },
  {
    name: "box_score",
    description: "Read the box score of one game by game ID (GET /{format}/BoxScore/{gameid}).",
    operationId: "BoxScore",
    path: "/{format}/BoxScore/{gameid}",
    params: ["gameid"],
    invoke: (c, a, f) => c.boxScore(arg(a, "gameid"), f),
  },
  {
    name: "box_scores_by_date",
    description: "Read the box scores of every game of a date (GET /{format}/BoxScores/{date}).",
    operationId: "BoxScoresByDate",
    path: "/{format}/BoxScores/{date}",
    params: ["date"],
    invoke: (c, a, f) => c.boxScoresByDate(arg(a, "date"), f),
  },
  {
    name: "box_scores_by_date_delta",
    description:
      "Read only the box scores that changed in the last N minutes (GET /{format}/BoxScoresDelta/{date}/{minutes}).",
    operationId: "BoxScoresByDateDelta",
    path: "/{format}/BoxScoresDelta/{date}/{minutes}",
    params: ["date", "minutes"],
    invoke: (c, a, f) => c.boxScoresByDateDelta(arg(a, "date"), arg(a, "minutes"), f),
  },
  {
    name: "current_season",
    description: "Read the season currently being played (GET /{format}/CurrentSeason).",
    operationId: "CurrentSeason",
    path: "/{format}/CurrentSeason",
    params: [],
    invoke: (c, _a, f) => c.currentSeason(f),
  },
  {
    name: "dfs_slates_by_date",
    description: "List the daily fantasy slates of a date (GET /{format}/DfsSlatesByDate/{date}).",
    operationId: "DfsSlatesByDate",
    path: "/{format}/DfsSlatesByDate/{date}",
    params: ["date"],
    invoke: (c, a, f) => c.dfsSlatesByDate(arg(a, "date"), f),
  },
  {
    name: "free_agents",
    description: "List the details of free agent players (GET /{format}/FreeAgents).",
    operationId: "PlayerDetailsByFreeAgent",
    path: "/{format}/FreeAgents",
    params: [],
    invoke: (c, _a, f) => c.freeAgents(f),
  },
  {
    name: "schedules",
    description:
      "Read the schedule of a season such as 2018, 2018PRE, 2018POST or 2018STAR (GET /{format}/Games/{season}).",
    operationId: "Schedules",
    path: "/{format}/Games/{season}",
    params: ["season"],
    invoke: (c, a, f) => c.schedules(arg(a, "season"), f),
  },
  {
    name: "games_by_date",
    description: "List the games played on a date (GET /{format}/GamesByDate/{date}).",
    operationId: "GamesByDate",
    path: "/{format}/GamesByDate/{date}",
    params: ["date"],
    invoke: (c, a, f) => c.gamesByDate(arg(a, "date"), f),
  },
  {
    name: "news",
    description: "Read the latest league news (GET /{format}/News).",
    operationId: "News",
    path: "/{format}/News",
    params: [],
    invoke: (c, _a, f) => c.news(f),
  },
  {
    name: "news_by_date",
    description: "Read the news published on a date (GET /{format}/NewsByDate/{date}).",
    operationId: "NewsByDate",
    path: "/{format}/NewsByDate/{date}",
    params: ["date"],
    invoke: (c, a, f) => c.newsByDate(arg(a, "date"), f),
  },
  {
    name: "news_by_player",
    description: "Read the news about one player (GET /{format}/NewsByPlayerID/{playerid}).",
    operationId: "NewsByPlayer",
    path: "/{format}/NewsByPlayerID/{playerid}",
    params: ["playerid"],
    invoke: (c, a, f) => c.newsByPlayer(arg(a, "playerid"), f),
  },
  {
    name: "player_details_by_player",
    description: "Read the details of one player (GET /{format}/Player/{playerid}).",
    operationId: "PlayerDetailsByPlayer",
    path: "/{format}/Player/{playerid}",
    params: ["playerid"],
    invoke: (c, a, f) => c.playerDetailsByPlayer(arg(a, "playerid"), f),
  },
  {
    name: "player_game_stats_by_date",
    description: "Read player game stats of a date (GET /{format}/PlayerGameStatsByDate/{date}).",
    operationId: "PlayerGameStatsByDate",
    path: "/{format}/PlayerGameStatsByDate/{date}",
    params: ["date"],
    invoke: (c, a, f) => c.playerGameStatsByDate(arg(a, "date"), f),
  },
  {
    name: "player_game_stats_by_player",
    description:
      "Read one player's game stats on a date (GET /{format}/PlayerGameStatsByPlayer/{date}/{playerid}).",
    operationId: "PlayerGameStatsByPlayer",
    path: "/{format}/PlayerGameStatsByPlayer/{date}/{playerid}",
    params: ["date", "playerid"],
    invoke: (c, a, f) => c.playerGameStatsByPlayer(arg(a, "date"), arg(a, "playerid"), f),
  },
  {
    name: "player_game_logs_by_season",
    description:
      "Read a player's game log of a season, optionally limited to N games (GET /{format}/PlayerGameStatsBySeason/{season}/{playerid}/{numberofgames}).",
    operationId: "PlayerGameLogsBySeason",
    path: "/{format}/PlayerGameStatsBySeason/{season}/{playerid}/{numberofgames}",
    params: ["season", "playerid", "numberofgames"],
    invoke: (c, a, f) =>
      c.playerGameLogsBySeason(arg(a, "season"), arg(a, "playerid"), arg(a, "numberofgames"), f),
  },
  {
    name: "player_season_stats",
    description: "Read the season stats of every player (GET /{format}/PlayerSeasonStats/{season}).",
    operationId: "PlayerSeasonStats",
    path: "/{format}/PlayerSeasonStats/{season}",
    params: ["season"],
    invoke: (c, a, f) => c.playerSeasonStats(arg(a, "season"), f),
  },
  {
    name: "player_season_stats_by_player",
    description:
      "Read one player's season stats (GET /{format}/PlayerSeasonStatsByPlayer/{season}/{playerid}).",
    operationId: "PlayerSeasonStatsByPlayer",
    path: "/{format}/PlayerSeasonStatsByPlayer/{season}/{playerid}",
    params: ["season", "playerid"],
    invoke: (c, a, f) => c.playerSeasonStatsByPlayer(arg(a, "season"), arg(a, "playerid"), f),
  },
  {
    name: "player_season_stats_by_team",
    description:
      "Read the season stats of a team's players (GET /{format}/PlayerSeasonStatsByTeam/{season}/{team}).",
    operationId: "PlayerSeasonStatsByTeam",
    path: "/{format}/PlayerSeasonStatsByTeam/{season}/{team}",
    params: ["season", "team"],
    invoke: (c, a, f) => c.playerSeasonStatsByTeam(arg(a, "season"), arg(a, "team"), f),
  },
  {
    name: "players",
    description: "List the active players (GET /{format}/Players).",
    operationId: "PlayerDetailsByActive",
    path: "/{format}/Players",
    params: [],
    invoke: (c, _a, f) => c.players(f),
  },
  {
    name: "players_by_team",
    description: "List the active players of a team (GET /{format}/Players/{team}).",
    operationId: "PlayersByTeam",
    path: "/{format}/Players/{team}",
    params: ["team"],
    invoke: (c, a, f) => c.playersByTeam(arg(a, "team"), f),
  },
  {
    name: "stadiums",
    description: "List every arena with its location and capacity (GET /{format}/Stadiums).",
    operationId: "Stadiums",
    path: "/{format}/Stadiums",
    params: [],
    invoke: (c, _a, f) => c.stadiums(f),
  },
  {
    name: "standings",
    description: "Read the standings of a season (GET /{format}/Standings/{season}).",
    operationId: "Standings",
    path: "/{format}/Standings/{season}",
    params: ["season"],
    invoke: (c, a, f) => c.standings(arg(a, "season"), f),
  },
  {
    name: "team_game_stats_by_date",
    description: "Read team game stats of a date (GET /{format}/TeamGameStatsByDate/{date}).",
    operationId: "TeamGameStatsByDate",
    path: "/{format}/TeamGameStatsByDate/{date}",
    params: ["date"],
    invoke: (c, a, f) => c.teamGameStatsByDate(arg(a, "date"), f),
  },
  {
    name: "team_game_logs_by_season",
    description:
      "Read a team's game log of a season, optionally limited to N games (GET /{format}/TeamGameStatsBySeason/{season}/{teamid}/{numberofgames}).",
    operationId: "TeamGameLogsBySeason",
    path: "/{format}/TeamGameStatsBySeason/{season}/{teamid}/{numberofgames}",
    params: ["season", "teamid", "numberofgames"],
    invoke: (c, a, f) =>
      c.teamGameLogsBySeason(arg(a, "season"), arg(a, "teamid"), arg(a, "numberofgames"), f),
  },
  {
    name: "team_season_stats",
    description: "Read the season stats of every team (GET /{format}/TeamSeasonStats/{season}).",
    operationId: "TeamSeasonStats",
    path: "/{format}/TeamSeasonStats/{season}",
    params: ["season"],
    invoke: (c, a, f) => c.teamSeasonStats(arg(a, "season"), f),
  },
  {
    name: "team_stats_allowed_by_position",
    description:
      "Read the team stats allowed by position (GET /{format}/TeamStatsAllowedByPosition/{season}).",
    operationId: "TeamStatsAllowedByPosition",
    path: "/{format}/TeamStatsAllowedByPosition/{season}",
    params: ["season"],
    invoke: (c, a, f) => c.teamStatsAllowedByPosition(arg(a, "season"), f),
  },
  {
    name: "teams_active",
    description: "List the active teams (GET /{format}/teams).",
    operationId: "TeamsActive",
    path: "/{format}/teams",
    params: [],
    invoke: (c, _a, f) => c.teamsActive(f),
  },
];

function schemaFor(params: readonly string[]): z.ZodObject<Record<string, z.ZodTypeAny>> {
  const shape: Record<string, z.ZodTypeAny> = { format: formatSchema };
  for (const param of params) {
    shape[param] = paramSchema.describe(`Path parameter \`${param}\``);
  }
  return z.object(shape).strict();
}

function textResult(data: unknown): McpToolResult {
  if (data === undefined) {
    return { content: [{ type: "text", text: "null" }] };
  }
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

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: NbaStatsClient): readonly McpTool[] {
  return ENDPOINTS.map((endpoint) => {
    const inputSchema = schemaFor(endpoint.params);
    return {
      name: endpoint.name,
      description: endpoint.description,
      method: "GET",
      path: endpoint.path,
      operationId: endpoint.operationId,
      inputSchema,
      handler: async (input: unknown): Promise<McpToolResult> => {
        const parsed = inputSchema.safeParse(input ?? {});
        if (!parsed.success) {
          return errorResult(parsed.error);
        }
        const raw = parsed.data as Record<string, string | undefined>;
        const args: Args = {};
        for (const param of endpoint.params) {
          const value = raw[param];
          if (value !== undefined) {
            args[param] = value;
          }
        }
        const format: Format = raw.format === "XML" ? "XML" : "JSON";
        try {
          return textResult(await endpoint.invoke(client, args, format));
        } catch (error) {
          return errorResult(error);
        }
      },
    };
  });
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: NbaStatsClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new NbaStatsClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new NbaStatsClient());
