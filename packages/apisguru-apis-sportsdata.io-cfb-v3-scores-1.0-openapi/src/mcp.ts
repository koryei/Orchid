import { z } from "zod";
import { CfbScoresClient, type ClientOptions, type ResponseFormat } from "./client.js";

const FormatInput = z
  .enum(["JSON", "XML"])
  .optional()
  .describe("Desired response format. Defaults to JSON when omitted.");

const emptyInput = z.object({ format: FormatInput }).strict();
const seasonInput = z
  .object({
    format: FormatInput,
    season: z
      .string()
      .min(1)
      .describe("Season string, optionally with season type suffix, for example 2019, 2019POST, 2020PRE."),
  })
  .strict();
const seasonWeekInput = z
  .object({
    format: FormatInput,
    season: z.string().min(1).describe("Season year, for example 2019 or 2020POST."),
    week: z.string().min(1).describe("Week number within the season, for example 1 or 12."),
  })
  .strict();
const teamInput = z
  .object({
    format: FormatInput,
    team: z.string().min(1).describe("Team abbreviation, for example SF or NYY."),
  })
  .strict();
const dateInput = z
  .object({
    format: FormatInput,
    date: z.string().min(1).describe("Game date, for example 2016-SEP-01 or 2017-SEP-10."),
  })
  .strict();
const playerIdInput = z
  .object({
    format: FormatInput,
    playerid: z.string().min(1).describe("Unique FantasyData player ID, for example 50002016."),
  })
  .strict();
const teamGameLogInput = z
  .object({
    format: FormatInput,
    season: z.string().min(1).describe("Season to get games from, for example 2019POST or 2020."),
    teamid: z.string().min(1).describe("Unique team ID, for example 1."),
    numberofgames: z.string().min(1).describe("How many games to return: all, 10 or 25."),
  })
  .strict();

export type EmptyInput = z.infer<typeof emptyInput>;
export type SeasonInput = z.infer<typeof seasonInput>;
export type SeasonWeekInput = z.infer<typeof seasonWeekInput>;
export type TeamInput = z.infer<typeof teamInput>;
export type DateInput = z.infer<typeof dateInput>;
export type PlayerIdInput = z.infer<typeof playerIdInput>;
export type TeamGameLogInput = z.infer<typeof teamGameLogInput>;

export interface McpTool<TInput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: unknown) => Promise<unknown>;
}

interface ToolDefinition<TInput> {
  name: string;
  description: string;
  method: string;
  path: string;
  operationId: string;
  inputSchema: z.ZodType<TInput>;
  call: (client: CfbScoresClient, input: TInput) => Promise<unknown>;
}

function requestFormat(input: unknown): ResponseFormat | undefined {
  if (input && typeof input === "object" && "format" in input) {
    const value = (input as { format?: unknown }).format;
    if (value === "XML" || value === "JSON") return value;
  }
  return undefined;
}

function makeTool<TInput>(
  definition: ToolDefinition<TInput>,
  options: ClientOptions = {},
): McpTool<TInput> {
  return {
    name: definition.name,
    description: definition.description,
    method: definition.method,
    path: definition.path,
    operationId: definition.operationId,
    inputSchema: definition.inputSchema,
    handler: async (input: unknown): Promise<unknown> => {
      const parsed = definition.inputSchema.parse(input);
      const format = requestFormat(parsed);
      const client = new CfbScoresClient(format ? { ...options, format } : options);
      return definition.call(client, parsed);
    },
  };
}

export const MCP_TOOLS: readonly McpTool<unknown>[] = [
  makeTool<EmptyInput>({
    name: "are_games_in_progress",
    description: "Returns true when at least one college football game is being played right now.",
    method: "GET",
    path: "/{format}/AreAnyGamesInProgress",
    operationId: "AreGamesInProgress",
    inputSchema: emptyInput,
    call: (client) => client.areGamesInProgress(),
  }),
  makeTool<EmptyInput>({
    name: "current_season",
    description: "Returns the current college football season year.",
    method: "GET",
    path: "/{format}/CurrentSeason",
    operationId: "CurrentSeason",
    inputSchema: emptyInput,
    call: (client) => client.currentSeason(),
  }),
  makeTool<EmptyInput>({
    name: "current_season_details",
    description: "Returns the current season descriptor including API season, week and year range.",
    method: "GET",
    path: "/{format}/CurrentSeasonDetails",
    operationId: "CurrentSeasonDetails",
    inputSchema: emptyInput,
    call: (client) => client.currentSeasonDetails(),
  }),
  makeTool<EmptyInput>({
    name: "current_season_type",
    description: "Returns the current season type label such as REG, POST or PRE.",
    method: "GET",
    path: "/{format}/CurrentSeasonType",
    operationId: "CurrentSeasontype",
    inputSchema: emptyInput,
    call: (client) => client.currentSeasonType(),
  }),
  makeTool<EmptyInput>({
    name: "current_week",
    description: "Returns the current week number of the college football season.",
    method: "GET",
    path: "/{format}/CurrentWeek",
    operationId: "CurrentWeek",
    inputSchema: emptyInput,
    call: (client) => client.currentWeek(),
  }),
  makeTool<SeasonInput>({
    name: "schedules",
    description: "Returns all games (schedule and scores) for a season, including preseason and postseason.",
    method: "GET",
    path: "/{format}/Games/{season}",
    operationId: "Schedules",
    inputSchema: seasonInput,
    call: (client, input) => client.schedules(input.season),
  }),
  makeTool<DateInput>({
    name: "games_by_date",
    description: "Returns every game played on a specific date.",
    method: "GET",
    path: "/{format}/GamesByDate/{date}",
    operationId: "GamesByDate",
    inputSchema: dateInput,
    call: (client, input) => client.gamesByDate(input.date),
  }),
  makeTool<SeasonWeekInput>({
    name: "games_by_week",
    description: "Returns all games for a given season and week.",
    method: "GET",
    path: "/{format}/GamesByWeek/{season}/{week}",
    operationId: "GamesByWeek",
    inputSchema: seasonWeekInput,
    call: (client, input) => client.gamesByWeek(input.season, input.week),
  }),
  makeTool<EmptyInput>({
    name: "injured_players",
    description: "Returns all currently injured college football players with injury details.",
    method: "GET",
    path: "/{format}/InjuredPlayers",
    operationId: "InjuredPlayers",
    inputSchema: emptyInput,
    call: (client) => client.injuredPlayers(),
  }),
  makeTool<EmptyInput>({
    name: "conference_hierarchy",
    description: "Returns the conference and division hierarchy with every team nested underneath.",
    method: "GET",
    path: "/{format}/LeagueHierarchy",
    operationId: "ConferenceHierarchyWithTeams",
    inputSchema: emptyInput,
    call: (client) => client.leagueHierarchy(),
  }),
  makeTool<PlayerIdInput>({
    name: "player_details_by_player",
    description: "Returns detailed player information for a single FantasyData player ID.",
    method: "GET",
    path: "/{format}/Player/{playerid}",
    operationId: "PlayerDetailsByPlayer",
    inputSchema: playerIdInput,
    call: (client, input) => client.playerDetailsByPlayer(input.playerid),
  }),
  makeTool<EmptyInput>({
    name: "player_details_by_active",
    description: "Returns all active college football players.",
    method: "GET",
    path: "/{format}/Players",
    operationId: "PlayerDetailsByActive",
    inputSchema: emptyInput,
    call: (client) => client.players(),
  }),
  makeTool<TeamInput>({
    name: "player_details_by_team",
    description: "Returns all players on a given team.",
    method: "GET",
    path: "/{format}/Players/{team}",
    operationId: "PlayerDetailsByTeam",
    inputSchema: teamInput,
    call: (client, input) => client.playersByTeam(input.team),
  }),
  makeTool<TeamInput>({
    name: "players_by_team_basic",
    description: "Returns a compact player listing for a team with only core identity fields.",
    method: "GET",
    path: "/{format}/PlayersBasic/{team}",
    operationId: "PlayersByTeamBasic",
    inputSchema: teamInput,
    call: (client, input) => client.playersBasicByTeam(input.team),
  }),
  makeTool<SeasonInput>({
    name: "schedules_basic",
    description: "Returns a compact schedule for a season with only core game fields.",
    method: "GET",
    path: "/{format}/SchedulesBasic/{season}",
    operationId: "SchedulesBasic",
    inputSchema: seasonInput,
    call: (client, input) => client.schedulesBasic(input.season),
  }),
  makeTool<SeasonWeekInput>({
    name: "games_by_week_basic",
    description: "Returns compact score records for a season and week.",
    method: "GET",
    path: "/{format}/ScoresBasic/{season}/{week}",
    operationId: "GamesByWeekBasic",
    inputSchema: seasonWeekInput,
    call: (client, input) => client.scoresBasic(input.season, input.week),
  }),
  makeTool<EmptyInput>({
    name: "stadiums",
    description: "Returns every stadium with location, dome flag and geo coordinates.",
    method: "GET",
    path: "/{format}/Stadiums",
    operationId: "Stadiums",
    inputSchema: emptyInput,
    call: (client) => client.stadiums(),
  }),
  makeTool<TeamGameLogInput>({
    name: "team_game_logs_by_season",
    description: "Returns a game by game log of total team statistics for a season and team.",
    method: "GET",
    path: "/{format}/TeamGameStatsBySeason/{season}/{teamid}/{numberofgames}",
    operationId: "TeamGameLogsBySeason",
    inputSchema: teamGameLogInput,
    call: (client, input) =>
      client.teamGameStatsBySeason(input.season, input.teamid, input.numberofgames),
  }),
  makeTool<SeasonWeekInput>({
    name: "team_game_stats_by_week",
    description: "Returns team statistics for every game in a given season and week.",
    method: "GET",
    path: "/{format}/TeamGameStatsByWeek/{season}/{week}",
    operationId: "TeamGameStatsByWeek",
    inputSchema: seasonWeekInput,
    call: (client, input) => client.teamGameStatsByWeek(input.season, input.week),
  }),
  makeTool<SeasonInput>({
    name: "team_season_stats_standings",
    description: "Returns aggregated team season statistics together with standings ranks.",
    method: "GET",
    path: "/{format}/TeamSeasonStats/{season}",
    operationId: "TeamSeasonStatsStandings",
    inputSchema: seasonInput,
    call: (client, input) => client.teamSeasonStats(input.season),
  }),
  makeTool<EmptyInput>({
    name: "teams",
    description: "Returns every college football team with conference, rank and record fields.",
    method: "GET",
    path: "/{format}/Teams",
    operationId: "Teams",
    inputSchema: emptyInput,
    call: (client) => client.teams(),
  }),
  makeTool<EmptyInput>({
    name: "teams_basic",
    description: "Returns a compact team listing with only identity and conference fields.",
    method: "GET",
    path: "/{format}/TeamsBasic",
    operationId: "TeamsBasic",
    inputSchema: emptyInput,
    call: (client) => client.teamsBasic(),
  }),
];

export function findTool(name: string): McpTool<unknown> | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
