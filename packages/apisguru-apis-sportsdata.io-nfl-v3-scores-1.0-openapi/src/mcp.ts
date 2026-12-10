import { z } from "zod";
import { NflScoresClient, type ClientOptions } from "./client.js";

/** Desired response format accepted by every NFL v3 Scores endpoint. */
const formatSchema = z
  .enum(["JSON", "XML"])
  .optional()
  .describe("Desired response format. Valid entries are JSON or XML. Defaults to JSON.");

const seasonSchema = z
  .string()
  .min(1)
  .describe("Year of the season, optionally suffixed with the season type, for example 2023, 2023REG, 2023PRE.");

const weekSchema = z
  .string()
  .min(1)
  .describe("Week of the season: preseason 0-4, regular season 1-18, postseason 1-4.");

const teamSchema = z.string().min(1).describe("Team abbreviation, for example WAS or SEA.");

const playerIdSchema = z.string().min(1).describe("Unique FantasyData player ID, for example 14257.");

const dateSchema = z.string().min(1).describe("Date of the resource, for example 2021-SEP-12.");

export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown) => Promise<unknown>;
}

interface ToolDefinition<S extends z.ZodTypeAny> {
  name: string;
  description: string;
  method: string;
  path: string;
  operationId: string;
  inputSchema: S;
  run: (input: z.infer<S>, client: NflScoresClient) => Promise<unknown>;
}

function defineTool<S extends z.ZodTypeAny>(definition: ToolDefinition<S>, options: ClientOptions): McpTool {
  return {
    name: definition.name,
    description: definition.description,
    method: definition.method,
    path: definition.path,
    operationId: definition.operationId,
    inputSchema: definition.inputSchema,
    handler: async (input: unknown): Promise<unknown> => {
      const parsed = definition.inputSchema.parse(input) as z.infer<S>;
      const client = new NflScoresClient(options);
      return definition.run(parsed, client);
    },
  };
}

const formatOnly = z.object({ format: formatSchema }).strict();

const seasonOnly = z.object({ season: seasonSchema, format: formatSchema }).strict();

const seasonWeek = z.object({ season: seasonSchema, week: weekSchema, format: formatSchema }).strict();

type ToolSpec = (options: ClientOptions) => McpTool;

const TOOL_SPECS: readonly ToolSpec[] = [
  (o) =>
    defineTool(
      {
        name: "teams_all",
        description: "Gets all NFL teams, including pro bowl teams.",
        method: "GET",
        path: "/{format}/AllTeams",
        operationId: "TeamsAll",
        inputSchema: formatOnly,
        run: (i, c) => c.teamsAll(i),
      },
      o
    ),
  (o) =>
    defineTool(
      {
        name: "are_games_in_progress",
        description: "Returns true when at least one NFL game is being played right now.",
        method: "GET",
        path: "/{format}/AreAnyGamesInProgress",
        operationId: "AreGamesInProgress",
        inputSchema: formatOnly,
        run: (i, c) => c.areGamesInProgress(i),
      },
      o
    ),
  (o) =>
    defineTool(
      {
        name: "bye_weeks",
        description: "Get bye weeks for the teams during a specified NFL season.",
        method: "GET",
        path: "/{format}/Byes/{season}",
        operationId: "ByeWeeks",
        inputSchema: seasonOnly,
        run: (i, c) => c.byeWeeks(i),
      },
      o
    ),
  (o) =>
    defineTool(
      {
        name: "season_current",
        description: "Year of the current NFL season.",
        method: "GET",
        path: "/{format}/CurrentSeason",
        operationId: "SeasonCurrent",
        inputSchema: formatOnly,
        run: (i, c) => c.currentSeason(i),
      },
      o
    ),
  (o) =>
    defineTool(
      {
        name: "week_current",
        description: "Number of the current week of the NFL season.",
        method: "GET",
        path: "/{format}/CurrentWeek",
        operationId: "WeekCurrent",
        inputSchema: formatOnly,
        run: (i, c) => c.currentWeek(i),
      },
      o
    ),
  (o) =>
    defineTool(
      {
        name: "depth_charts",
        description: "Depth charts for all NFL teams split by offense, defense and special teams.",
        method: "GET",
        path: "/{format}/DepthCharts",
        operationId: "DepthCharts",
        inputSchema: formatOnly,
        run: (i, c) => c.depthCharts(i),
      },
      o
    ),
  (o) =>
    defineTool(
      {
        name: "free_agents",
        description: "Player details for every free agent.",
        method: "GET",
        path: "/{format}/FreeAgents",
        operationId: "PlayerDetailsByFreeAgents",
        inputSchema: formatOnly,
        run: (i, c) => c.freeAgents(i),
      },
      o
    ),
  (o) =>
    defineTool(
      {
        name: "game_stats_by_season",
        description: "Game statistics for an entire season.",
        method: "GET",
        path: "/{format}/GameStats/{season}",
        operationId: "GameStatsBySeasonDeprecatedUseTeamGameStatsInstead",
        inputSchema: seasonOnly,
        run: (i, c) => c.gameStatsBySeason(i),
      },
      o
    ),
  (o) =>
    defineTool(
      {
        name: "game_stats_by_week",
        description: "Game statistics for a single week of a season.",
        method: "GET",
        path: "/{format}/GameStatsByWeek/{season}/{week}",
        operationId: "GameStatsByWeekDeprecatedUseTeamGameStatsInstead",
        inputSchema: seasonWeek,
        run: (i, c) => c.gameStatsByWeek(i),
      },
      o
    ),
  (o) =>
    defineTool(
      {
        name: "season_last_completed",
        description: "Year of the most recently completed NFL season.",
        method: "GET",
        path: "/{format}/LastCompletedSeason",
        operationId: "SeasonLastCompleted",
        inputSchema: formatOnly,
        run: (i, c) => c.lastCompletedSeason(i),
      },
      o
    ),
  (o) =>
    defineTool(
      {
        name: "week_last_completed",
        description: "Number of the last completed week of the NFL season.",
        method: "GET",
        path: "/{format}/LastCompletedWeek",
        operationId: "WeekLastCompleted",
        inputSchema: formatOnly,
        run: (i, c) => c.lastCompletedWeek(i),
      },
      o
    ),
  (o) =>
    defineTool(
      {
        name: "news",
        description: "Latest NFL news items.",
        method: "GET",
        path: "/{format}/News",
        operationId: "News",
        inputSchema: formatOnly,
        run: (i, c) => c.news(i),
      },
      o
    ),
  (o) =>
    defineTool(
      {
        name: "news_by_date",
        description: "NFL news published on a specific date.",
        method: "GET",
        path: "/{format}/NewsByDate/{date}",
        operationId: "NewsByDate",
        inputSchema: z.object({ date: dateSchema, format: formatSchema }).strict(),
        run: (i, c) => c.newsByDate(i),
      },
      o
    ),
  (o) =>
    defineTool(
      {
        name: "news_by_player",
        description: "NFL news mentioning a specific player.",
        method: "GET",
        path: "/{format}/NewsByPlayerID/{playerid}",
        operationId: "NewsByPlayer",
        inputSchema: z.object({ playerid: playerIdSchema, format: formatSchema }).strict(),
        run: (i, c) => c.newsByPlayer(i),
      },
      o
    ),
  (o) =>
    defineTool(
      {
        name: "news_by_team",
        description: "NFL news for a specific team.",
        method: "GET",
        path: "/{format}/NewsByTeam/{team}",
        operationId: "NewsByTeam",
        inputSchema: z.object({ team: teamSchema, format: formatSchema }).strict(),
        run: (i, c) => c.newsByTeam(i),
      },
      o
    ),
  (o) =>
    defineTool(
      {
        name: "x_ping",
        description: "Ping the NFL API, sleeping the requested number of seconds before responding.",
        method: "GET",
        path: "/{format}/Ping/{seconds}",
        operationId: "XPing",
        inputSchema: z
          .object({ seconds: z.string().min(1).describe("Number of seconds to sleep before responding."), format: formatSchema })
          .strict(),
        run: (i, c) => c.ping(i),
      },
      o
    ),
  (o) =>
    defineTool(
      {
        name: "player_details",
        description: "Full details, latest news and season stats for one player.",
        method: "GET",
        path: "/{format}/Player/{playerid}",
        operationId: "PlayerDetailsByPlayer",
        inputSchema: z.object({ playerid: playerIdSchema, format: formatSchema }).strict(),
        run: (i, c) => c.playerDetails(i),
      },
      o
    ),
  (o) =>
    defineTool(
      {
        name: "players",
        description: "Player details for all available players.",
        method: "GET",
        path: "/{format}/Players",
        operationId: "PlayerDetailsByAvailable",
        inputSchema: formatOnly,
        run: (i, c) => c.players(i),
      },
      o
    ),
  (o) =>
    defineTool(
      {
        name: "players_by_team",
        description: "Player details for every player on a team.",
        method: "GET",
        path: "/{format}/Players/{team}",
        operationId: "PlayerDetailsByTeam",
        inputSchema: z.object({ team: teamSchema, format: formatSchema }).strict(),
        run: (i, c) => c.playersByTeam(i),
      },
      o
    ),
  (o) =>
    defineTool(
      {
        name: "players_basic_by_team",
        description: "Basic player listing for a team.",
        method: "GET",
        path: "/{format}/PlayersBasic/{team}",
        operationId: "PlayersByTeamBasic",
        inputSchema: z.object({ team: teamSchema, format: formatSchema }).strict(),
        run: (i, c) => c.playersBasicByTeam(i),
      },
      o
    ),
  (o) =>
    defineTool(
      {
        name: "referees",
        description: "Full list of NFL referees.",
        method: "GET",
        path: "/{format}/Referees",
        operationId: "Referees",
        inputSchema: formatOnly,
        run: (i, c) => c.referees(i),
      },
      o
    ),
  (o) =>
    defineTool(
      {
        name: "rookies",
        description: "Player details for every rookie of a draft year.",
        method: "GET",
        path: "/{format}/Rookies/{season}",
        operationId: "PlayerDetailsByRookieDraftYear",
        inputSchema: seasonOnly,
        run: (i, c) => c.rookies(i),
      },
      o
    ),
  (o) =>
    defineTool(
      {
        name: "schedule",
        description: "Game schedule for a specified season.",
        method: "GET",
        path: "/{format}/Schedules/{season}",
        operationId: "Schedule",
        inputSchema: seasonOnly,
        run: (i, c) => c.schedules(i),
      },
      o
    ),
  (o) =>
    defineTool(
      {
        name: "schedule_basic",
        description: "Compact game schedule for a specified season.",
        method: "GET",
        path: "/{format}/SchedulesBasic/{season}",
        operationId: "ScheduleBasic",
        inputSchema: seasonOnly,
        run: (i, c) => c.schedulesBasic(i),
      },
      o
    ),
  (o) =>
    defineTool(
      {
        name: "scores_by_season",
        description: "Game scores for a specified season.",
        method: "GET",
        path: "/{format}/Scores/{season}",
        operationId: "ScoresBySeason",
        inputSchema: seasonOnly,
        run: (i, c) => c.scoresBySeason(i),
      },
      o
    ),
  (o) =>
    defineTool(
      {
        name: "scores_by_week_basic",
        description: "Basic game scores for a specified week of a season.",
        method: "GET",
        path: "/{format}/ScoresBasic/{season}/{week}",
        operationId: "ScoresByWeekBasic",
        inputSchema: seasonWeek,
        run: (i, c) => c.scoresByWeekBasic(i),
      },
      o
    ),
  (o) =>
    defineTool(
      {
        name: "scores_by_date",
        description: "Game scores for a specified date.",
        method: "GET",
        path: "/{format}/ScoresByDate/{date}",
        operationId: "ScoresByDate",
        inputSchema: z.object({ date: dateSchema, format: formatSchema }).strict(),
        run: (i, c) => c.scoresByDate(i),
      },
      o
    ),
  (o) =>
    defineTool(
      {
        name: "scores_by_week",
        description: "Game scores for a specified week of a season.",
        method: "GET",
        path: "/{format}/ScoresByWeek/{season}/{week}",
        operationId: "ScoresByWeek",
        inputSchema: seasonWeek,
        run: (i, c) => c.scoresByWeek(i),
      },
      o
    ),
  (o) =>
    defineTool(
      {
        name: "scores_simulation",
        description: "Simulated live NFL scores progressed by a number of plays.",
        method: "GET",
        path: "/{format}/SimulatedScores/{numberofplays}",
        operationId: "ScoresByWeekSimulation",
        inputSchema: z
          .object({
            numberofplays: z.string().min(1).describe("Number of plays to progress in the simulation."),
            format: formatSchema,
          })
          .strict(),
        run: (i, c) => c.simulatedScores(i),
      },
      o
    ),
  (o) =>
    defineTool(
      {
        name: "stadiums",
        description: "All NFL stadiums.",
        method: "GET",
        path: "/{format}/Stadiums",
        operationId: "Stadiums",
        inputSchema: formatOnly,
        run: (i, c) => c.stadiums(i),
      },
      o
    ),
  (o) =>
    defineTool(
      {
        name: "standings",
        description: "Standings for a specified season.",
        method: "GET",
        path: "/{format}/Standings/{season}",
        operationId: "Standings",
        inputSchema: seasonOnly,
        run: (i, c) => c.standings(i),
      },
      o
    ),
  (o) =>
    defineTool(
      {
        name: "team_game_stats",
        description: "Team statistics for every game of a week.",
        method: "GET",
        path: "/{format}/TeamGameStats/{season}/{week}",
        operationId: "TeamGameStats",
        inputSchema: seasonWeek,
        run: (i, c) => c.teamGameStats(i),
      },
      o
    ),
  (o) =>
    defineTool(
      {
        name: "team_game_logs_by_season",
        description: "Game by game log of total team statistics for a season.",
        method: "GET",
        path: "/{format}/TeamGameStatsBySeason/{season}/{teamid}/{numberofgames}",
        operationId: "TeamGameLogsBySeason",
        inputSchema: z
          .object({
            season: seasonSchema,
            teamid: z.string().min(1).describe("Unique ID of the team, for example 8."),
            numberofgames: z.string().min(1).describe("How many games to return, for example all, 10 or 25."),
            format: formatSchema,
          })
          .strict(),
        run: (i, c) => c.teamGameLogsBySeason(i),
      },
      o
    ),
  (o) =>
    defineTool(
      {
        name: "team_season_stats",
        description: "Aggregated team statistics for a season.",
        method: "GET",
        path: "/{format}/TeamSeasonStats/{season}",
        operationId: "TeamSeasonStats",
        inputSchema: seasonOnly,
        run: (i, c) => c.teamSeasonStats(i),
      },
      o
    ),
  (o) =>
    defineTool(
      {
        name: "teams_active",
        description: "All active NFL teams.",
        method: "GET",
        path: "/{format}/Teams",
        operationId: "TeamsActive",
        inputSchema: formatOnly,
        run: (i, c) => c.teamsActive(i),
      },
      o
    ),
  (o) =>
    defineTool(
      {
        name: "teams_by_season",
        description: "Teams that played in a specified season.",
        method: "GET",
        path: "/{format}/Teams/{season}",
        operationId: "TeamsBySeason",
        inputSchema: seasonOnly,
        run: (i, c) => c.teamsBySeason(i),
      },
      o
    ),
  (o) =>
    defineTool(
      {
        name: "teams_basic",
        description: "Basic listing of all NFL teams.",
        method: "GET",
        path: "/{format}/TeamsBasic",
        operationId: "TeamsBasic",
        inputSchema: formatOnly,
        run: (i, c) => c.teamsBasic(i),
      },
      o
    ),
  (o) =>
    defineTool(
      {
        name: "timeframes",
        description: "Detailed information about past, present and future timeframes.",
        method: "GET",
        path: "/{format}/Timeframes/{type}",
        operationId: "Timeframes",
        inputSchema: z
          .object({
            type: z
              .enum(["current", "upcoming", "completed", "recent", "all"])
              .describe("Type of timeframes to return."),
            format: formatSchema,
          })
          .strict(),
        run: (i, c) => c.timeframes(i),
      },
      o
    ),
  (o) =>
    defineTool(
      {
        name: "season_upcoming",
        description: "Year of the current or next upcoming NFL season.",
        method: "GET",
        path: "/{format}/UpcomingSeason",
        operationId: "SeasonUpcoming",
        inputSchema: formatOnly,
        run: (i, c) => c.upcomingSeason(i),
      },
      o
    ),
  (o) =>
    defineTool(
      {
        name: "week_upcoming",
        description: "Number of the upcoming week of the NFL season.",
        method: "GET",
        path: "/{format}/UpcomingWeek",
        operationId: "WeekUpcoming",
        inputSchema: formatOnly,
        run: (i, c) => c.upcomingWeek(i),
      },
      o
    ),
];

/** Build the full MCP tool catalog bound to the given client options. */
export function createTools(options: ClientOptions = {}): McpTool[] {
  return TOOL_SPECS.map((spec) => spec(options));
}

/** Every MCP tool for the NFL v3 Scores API, one per OpenAPI operation. */
export const MCP_TOOLS: readonly McpTool[] = createTools();

/** Look up a single MCP tool by its semantic name. */
export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
