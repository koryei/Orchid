/**
 * Semantic MCP server for the SportsDataIO NFL v3 Stats API.
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import {
  NflStatsClient,
  type JsonObject,
  type LeaderColumn,
  type LeaderPosition,
  type PlayersToInclude,
  type ResponseFormat,
  type TimeframeType,
} from "./client";
import { assertSafeToolInput } from "./security";

/** Context handed to every MCP tool handler. */
export interface McpToolContext {
  readonly client: NflStatsClient;
}

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: NflStatsClient) => Promise<unknown>;
}

const formatSchema = z
  .enum(["JSON", "XML"])
  .default("JSON")
  .describe("Desired response format. Valid entries are XML or JSON.");

const seasonSchema = z
  .string()
  .min(4)
  .max(32)
  .describe(
    "Year of the season and the season type, for example 2015REG, 2015PRE or 2015POST. Without a season type the regular season is used."
  );

const weekSchema = z
  .string()
  .min(1)
  .max(8)
  .describe("Week of the season: preseason 0 to 4, regular season 1 to 17, postseason 1 to 4.");

const teamSchema = z.string().min(2).max(8).describe("Abbreviation of the team, for example WAS.");

const positionSchema = z
  .enum(["ALL", "OFFENSE", "QB", "RB", "WR", "TE", "DEFENSE", "DL", "LB", "DB", "K"])
  .default("ALL")
  .describe("Player position to filter by.");

const columnSchema = z
  .enum(["FantasyPoints", "PassingYards", "RushingYards", "Receptions", "Sacks", "Interceptions", "Touchdowns"])
  .describe("Response member to sort results by.");

const playersToIncludeSchema = z
  .enum(["all", "fantasy", "idp"])
  .default("all")
  .describe("Subcategory of players to include in the returned records.");

const minutesSchema = z
  .string()
  .min(1)
  .max(8)
  .describe("Only return statistics that changed in the last X minutes.");

const dateSchema = z
  .string()
  .min(4)
  .max(24)
  .describe("A date in the documented format, for example 2014-SEP-21.");

const playerIdSchema = z
  .string()
  .min(1)
  .max(24)
  .describe("Unique FantasyData player ID, for example 732.");

const scoreIdSchema = z
  .string()
  .min(1)
  .max(24)
  .describe("The ScoreID of the game, for example 16247.");

const numberOfPlaysSchema = z
  .string()
  .min(1)
  .max(16)
  .describe("The number of plays to progress in the live game simulation, for example 0 or 150.");

const numberOfGamesSchema = z
  .string()
  .min(1)
  .max(16)
  .describe("How many games to return, for example all, 10 or 25.");

const teamIdSchema = z.string().min(1).max(16).describe("Unique ID of the team, for example 8.");

const timeframeTypeSchema = z
  .enum(["current", "upcoming", "completed", "recent", "all"])
  .describe("The type of timeframes to return.");

let sharedClient: NflStatsClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): NflStatsClient {
  if (sharedClient === null) {
    sharedClient = new NflStatsClient();
  }
  return sharedClient;
}

interface ToolSpec<S extends z.ZodObject<z.ZodRawShape>> {
  readonly name: string;
  readonly description: string;
  readonly path: string;
  readonly inputSchema: S;
  readonly run: (input: z.infer<S>, client: NflStatsClient) => Promise<unknown>;
}

/**
 * Builds one MCP tool.
 *
 * Raw input is bounded (depth, size, key count, prototype-polluting keys)
 * before Zod validates it, and the schema is strict so unknown keys are
 * rejected instead of silently merged into the parsed payload.
 */
function defineTool<S extends z.ZodObject<z.ZodRawShape>>(spec: ToolSpec<S>): McpTool {
  const schema = spec.inputSchema.strict();
  return {
    name: spec.name,
    description: spec.description,
    method: "GET",
    path: spec.path,
    inputSchema: schema,
    handler: (input: unknown, client?: NflStatsClient): Promise<unknown> => {
      assertSafeToolInput(input);
      const parsed = schema.parse(input) as z.infer<S>;
      const active = client ?? getSharedClient();
      return spec.run(parsed, active);
    },
  };
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = [
  defineTool({
    name: "LegacyBoxScoresActive",
    description: "Box scores for all games that are in progress or updated within the last 30 minutes.",
    path: "/{format}/ActiveBoxScores",
    inputSchema: z.object({ format: formatSchema }),
    run: (i, c) => c.activeBoxScores(i.format as ResponseFormat),
  }),
  defineTool({
    name: "TeamsAll",
    description: "Gets all teams, including pro bowl teams.",
    path: "/{format}/AllTeams",
    inputSchema: z.object({ format: formatSchema }),
    run: (i, c) => c.allTeams(i.format as ResponseFormat),
  }),
  defineTool({
    name: "AreGamesInProgress",
    description: "Returns true if at least one game is being played right now.",
    path: "/{format}/AreAnyGamesInProgress",
    inputSchema: z.object({ format: formatSchema }),
    run: (i, c) => c.areGamesInProgress(i.format as ResponseFormat),
  }),
  defineTool({
    name: "LegacyBoxScore",
    description: "Legacy box score for one game identified by season, week and home team.",
    path: "/{format}/BoxScore/{season}/{week}/{hometeam}",
    inputSchema: z.object({
      format: formatSchema,
      season: seasonSchema,
      week: weekSchema,
      hometeam: teamSchema,
    }),
    run: (i, c) => c.boxScore(i.season, i.week, i.hometeam, i.format as ResponseFormat),
  }),
  defineTool({
    name: "BoxScoreByScoreidV",
    description: "Box score v3 for one game identified by ScoreID.",
    path: "/{format}/BoxScoreByScoreIDV3/{scoreid}",
    inputSchema: z.object({ format: formatSchema, scoreid: scoreIdSchema }),
    run: (i, c) => c.boxScoreByScoreId(i.scoreid, i.format as ResponseFormat),
  }),
  defineTool({
    name: "BoxScoreV",
    description: "Box score v3 for one game identified by season, week and a team playing in it.",
    path: "/{format}/BoxScoreV3/{season}/{week}/{hometeam}",
    inputSchema: z.object({
      format: formatSchema,
      season: seasonSchema,
      week: weekSchema,
      hometeam: teamSchema,
    }),
    run: (i, c) => c.boxScoreV3(i.season, i.week, i.hometeam, i.format as ResponseFormat),
  }),
  defineTool({
    name: "LegacyBoxScores",
    description: "All legacy box scores for a given season and week.",
    path: "/{format}/BoxScores/{season}/{week}",
    inputSchema: z.object({ format: formatSchema, season: seasonSchema, week: weekSchema }),
    run: (i, c) => c.boxScores(i.season, i.week, i.format as ResponseFormat),
  }),
  defineTool({
    name: "LegacyBoxScoresDelta",
    description: "Legacy box scores for a season and week, limited to player stats changed in the last X minutes.",
    path: "/{format}/BoxScoresDelta/{season}/{week}/{minutes}",
    inputSchema: z.object({
      format: formatSchema,
      season: seasonSchema,
      week: weekSchema,
      minutes: minutesSchema,
    }),
    run: (i, c) => c.boxScoresDelta(i.season, i.week, i.minutes, i.format as ResponseFormat),
  }),
  defineTool({
    name: "BoxScoresDeltaV",
    description: "Box scores v3 delta for a season and week filtered by player subcategory.",
    path: "/{format}/BoxScoresDeltaV3/{season}/{week}/{playerstoinclude}/{minutes}",
    inputSchema: z.object({
      format: formatSchema,
      season: seasonSchema,
      week: weekSchema,
      playerstoinclude: playersToIncludeSchema,
      minutes: minutesSchema,
    }),
    run: (i, c) =>
      c.boxScoresDeltaV3(
        i.season,
        i.week,
        i.playerstoinclude as PlayersToInclude,
        i.minutes,
        i.format as ResponseFormat
      ),
  }),
  defineTool({
    name: "ByeWeeks",
    description: "Bye weeks for the teams during a specified NFL season.",
    path: "/{format}/Byes/{season}",
    inputSchema: z.object({ format: formatSchema, season: seasonSchema }),
    run: (i, c) => c.byeWeeks(i.season, i.format as ResponseFormat),
  }),
  defineTool({
    name: "SeasonCurrent",
    description: "Year of the current NFL season.",
    path: "/{format}/CurrentSeason",
    inputSchema: z.object({ format: formatSchema }),
    run: (i, c) => c.currentSeason(i.format as ResponseFormat),
  }),
  defineTool({
    name: "WeekCurrent",
    description: "Number of the current week of the NFL season.",
    path: "/{format}/CurrentWeek",
    inputSchema: z.object({ format: formatSchema }),
    run: (i, c) => c.currentWeek(i.format as ResponseFormat),
  }),
  defineTool({
    name: "DailyFantasyPlayers",
    description: "Daily fantasy players and salaries for a given contest date.",
    path: "/{format}/DailyFantasyPlayers/{date}",
    inputSchema: z.object({ format: formatSchema, date: dateSchema }),
    run: (i, c) => c.dailyFantasyPlayers(i.date, i.format as ResponseFormat),
  }),
  defineTool({
    name: "DailyFantasyScoring",
    description: "Daily fantasy scoring for a given contest date.",
    path: "/{format}/DailyFantasyPoints/{date}",
    inputSchema: z.object({ format: formatSchema, date: dateSchema }),
    run: (i, c) => c.dailyFantasyPoints(i.date, i.format as ResponseFormat),
  }),
  defineTool({
    name: "DfsSlatesByDate",
    description: "DFS slates for a given date.",
    path: "/{format}/DfsSlatesByDate/{date}",
    inputSchema: z.object({ format: formatSchema, date: dateSchema }),
    run: (i, c) => c.dfsSlatesByDate(i.date, i.format as ResponseFormat),
  }),
  defineTool({
    name: "DfsSlatesByWeek",
    description: "DFS slates for a given season and week.",
    path: "/{format}/DfsSlatesByWeek/{season}/{week}",
    inputSchema: z.object({ format: formatSchema, season: seasonSchema, week: weekSchema }),
    run: (i, c) => c.dfsSlatesByWeek(i.season, i.week, i.format as ResponseFormat),
  }),
  defineTool({
    name: "FantasyDefenseGameStats",
    description: "Fantasy defense statistics per game for a season and week.",
    path: "/{format}/FantasyDefenseByGame/{season}/{week}",
    inputSchema: z.object({ format: formatSchema, season: seasonSchema, week: weekSchema }),
    run: (i, c) => c.fantasyDefenseByGame(i.season, i.week, i.format as ResponseFormat),
  }),
  defineTool({
    name: "FantasyDefenseGameStatsByTeam",
    description: "Fantasy defense statistics per game for one team.",
    path: "/{format}/FantasyDefenseByGameByTeam/{season}/{week}/{team}",
    inputSchema: z.object({
      format: formatSchema,
      season: seasonSchema,
      week: weekSchema,
      team: teamSchema,
    }),
    run: (i, c) => c.fantasyDefenseByGameByTeam(i.season, i.week, i.team, i.format as ResponseFormat),
  }),
  defineTool({
    name: "FantasyDefenseSeasonStats",
    description: "Fantasy defense statistics for a whole season.",
    path: "/{format}/FantasyDefenseBySeason/{season}",
    inputSchema: z.object({ format: formatSchema, season: seasonSchema }),
    run: (i, c) => c.fantasyDefenseBySeason(i.season, i.format as ResponseFormat),
  }),
  defineTool({
    name: "FantasyDefenseSeasonStatsByTeam",
    description: "Fantasy defense statistics for a whole season for one team.",
    path: "/{format}/FantasyDefenseBySeasonByTeam/{season}/{team}",
    inputSchema: z.object({ format: formatSchema, season: seasonSchema, team: teamSchema }),
    run: (i, c) => c.fantasyDefenseBySeasonByTeam(i.season, i.team, i.format as ResponseFormat),
  }),
  defineTool({
    name: "FantasyPlayersWithAdp",
    description: "Draftable fantasy football players sorted by average draft position.",
    path: "/{format}/FantasyPlayers",
    inputSchema: z.object({ format: formatSchema }),
    run: (i, c) => c.fantasyPlayers(i.format as ResponseFormat),
  }),
  defineTool({
    name: "IdpFantasyPlayersWithAdp",
    description: "Top IDP fantasy players ordered by average draft position for IDP.",
    path: "/{format}/FantasyPlayersIDP",
    inputSchema: z.object({ format: formatSchema }),
    run: (i, c) => c.idpFantasyPlayers(i.format as ResponseFormat),
  }),
  defineTool({
    name: "LegacyBoxScoresFinal",
    description: "Final legacy box scores.",
    path: "/{format}/FinalBoxScores",
    inputSchema: z.object({ format: formatSchema }),
    run: (i, c) => c.finalBoxScores(i.format as ResponseFormat),
  }),
  defineTool({
    name: "PlayerDetailsByFreeAgents",
    description: "Player details for all free agents.",
    path: "/{format}/FreeAgents",
    inputSchema: z.object({ format: formatSchema }),
    run: (i, c) => c.freeAgents(i.format as ResponseFormat),
  }),
  defineTool({
    name: "LeagueLeadersByWeek",
    description: "League leaders for one week filtered by position and sorted column.",
    path: "/{format}/GameLeagueLeaders/{season}/{week}/{position}/{column}",
    inputSchema: z.object({
      format: formatSchema,
      season: seasonSchema,
      week: weekSchema,
      position: positionSchema,
      column: columnSchema,
    }),
    run: (i, c) =>
      c.leagueLeadersByWeek(
        i.season,
        i.week,
        i.position as LeaderPosition,
        i.column as LeaderColumn,
        i.format as ResponseFormat
      ),
  }),
  defineTool({
    name: "GameStatsBySeasonDeprecatedUseTeamGameStatsInstead",
    description: "Game stats for a specified season.",
    path: "/{format}/GameStats/{season}",
    inputSchema: z.object({ format: formatSchema, season: seasonSchema }),
    run: (i, c) => c.gameStatsBySeason(i.season, i.format as ResponseFormat),
  }),
  defineTool({
    name: "GameStatsByWeekDeprecatedUseTeamGameStatsInstead",
    description: "Game stats for a specified season and week.",
    path: "/{format}/GameStatsByWeek/{season}/{week}",
    inputSchema: z.object({ format: formatSchema, season: seasonSchema, week: weekSchema }),
    run: (i, c) => c.gameStatsByWeek(i.season, i.week, i.format as ResponseFormat),
  }),
  defineTool({
    name: "Injuries",
    description: "Injury reports for a season and week.",
    path: "/{format}/Injuries/{season}/{week}",
    inputSchema: z.object({ format: formatSchema, season: seasonSchema, week: weekSchema }),
    run: (i, c) => c.injuries(i.season, i.week, i.format as ResponseFormat),
  }),
  defineTool({
    name: "InjuriesByTeam",
    description: "Injury reports for a season, week and team.",
    path: "/{format}/Injuries/{season}/{week}/{team}",
    inputSchema: z.object({
      format: formatSchema,
      season: seasonSchema,
      week: weekSchema,
      team: teamSchema,
    }),
    run: (i, c) => c.injuriesByTeam(i.season, i.week, i.team, i.format as ResponseFormat),
  }),
  defineTool({
    name: "SeasonLastCompleted",
    description: "Year of the most recently completed season.",
    path: "/{format}/LastCompletedSeason",
    inputSchema: z.object({ format: formatSchema }),
    run: (i, c) => c.lastCompletedSeason(i.format as ResponseFormat),
  }),
  defineTool({
    name: "WeekLastCompleted",
    description: "Number of the most recently completed week of the NFL season.",
    path: "/{format}/LastCompletedWeek",
    inputSchema: z.object({ format: formatSchema }),
    run: (i, c) => c.lastCompletedWeek(i.format as ResponseFormat),
  }),
  defineTool({
    name: "LegacyBoxScoresLive",
    description: "Live legacy box scores.",
    path: "/{format}/LiveBoxScores",
    inputSchema: z.object({ format: formatSchema }),
    run: (i, c) => c.liveBoxScores(i.format as ResponseFormat),
  }),
  defineTool({
    name: "News",
    description: "Latest NFL news items.",
    path: "/{format}/News",
    inputSchema: z.object({ format: formatSchema }),
    run: (i, c) => c.news(i.format as ResponseFormat),
  }),
  defineTool({
    name: "NewsByDate",
    description: "NFL news for a given date.",
    path: "/{format}/NewsByDate/{date}",
    inputSchema: z.object({ format: formatSchema, date: dateSchema }),
    run: (i, c) => c.newsByDate(i.date, i.format as ResponseFormat),
  }),
  defineTool({
    name: "NewsByPlayer",
    description: "NFL news for a given player ID.",
    path: "/{format}/NewsByPlayerID/{playerid}",
    inputSchema: z.object({ format: formatSchema, playerid: playerIdSchema }),
    run: (i, c) => c.newsByPlayer(i.playerid, i.format as ResponseFormat),
  }),
  defineTool({
    name: "NewsByTeam",
    description: "NFL news for a given team.",
    path: "/{format}/NewsByTeam/{team}",
    inputSchema: z.object({ format: formatSchema, team: teamSchema }),
    run: (i, c) => c.newsByTeam(i.team, i.format as ResponseFormat),
  }),
  defineTool({
    name: "PlayerDetailsByPlayer",
    description: "Full details for one player by player ID.",
    path: "/{format}/Player/{playerid}",
    inputSchema: z.object({ format: formatSchema, playerid: playerIdSchema }),
    run: (i, c) => c.player(i.playerid, i.format as ResponseFormat),
  }),
  defineTool({
    name: "PlayerGameRedZoneStatsInsideFive",
    description: "Player game red zone statistics inside the five yard line.",
    path: "/{format}/PlayerGameRedZoneInsideFiveStats/{season}/{week}",
    inputSchema: z.object({ format: formatSchema, season: seasonSchema, week: weekSchema }),
    run: (i, c) => c.playerGameRedZoneStatsInsideFive(i.season, i.week, i.format as ResponseFormat),
  }),
  defineTool({
    name: "PlayerGameRedZoneStatsInsideTen",
    description: "Player game red zone statistics inside the ten yard line.",
    path: "/{format}/PlayerGameRedZoneInsideTenStats/{season}/{week}",
    inputSchema: z.object({ format: formatSchema, season: seasonSchema, week: weekSchema }),
    run: (i, c) => c.playerGameRedZoneStatsInsideTen(i.season, i.week, i.format as ResponseFormat),
  }),
  defineTool({
    name: "PlayerGameRedZoneStats",
    description: "Player game red zone statistics.",
    path: "/{format}/PlayerGameRedZoneStats/{season}/{week}",
    inputSchema: z.object({ format: formatSchema, season: seasonSchema, week: weekSchema }),
    run: (i, c) => c.playerGameRedZoneStats(i.season, i.week, i.format as ResponseFormat),
  }),
  defineTool({
    name: "PlayerGameStatsByPlayer",
    description: "Player game statistics for one player in one week.",
    path: "/{format}/PlayerGameStatsByPlayerID/{season}/{week}/{playerid}",
    inputSchema: z.object({
      format: formatSchema,
      season: seasonSchema,
      week: weekSchema,
      playerid: playerIdSchema,
    }),
    run: (i, c) => c.playerGameStatsByPlayer(i.season, i.week, i.playerid, i.format as ResponseFormat),
  }),
  defineTool({
    name: "PlayerGameLogsBySeason",
    description: "Game by game log for one player across a season.",
    path: "/{format}/PlayerGameStatsBySeason/{season}/{playerid}/{numberofgames}",
    inputSchema: z.object({
      format: formatSchema,
      season: seasonSchema,
      playerid: playerIdSchema,
      numberofgames: numberOfGamesSchema,
    }),
    run: (i, c) =>
      c.playerGameLogsBySeason(i.season, i.playerid, i.numberofgames, i.format as ResponseFormat),
  }),
  defineTool({
    name: "PlayerGameStatsByTeam",
    description: "Player game statistics for one team in one week.",
    path: "/{format}/PlayerGameStatsByTeam/{season}/{week}/{team}",
    inputSchema: z.object({
      format: formatSchema,
      season: seasonSchema,
      week: weekSchema,
      team: teamSchema,
    }),
    run: (i, c) => c.playerGameStatsByTeam(i.season, i.week, i.team, i.format as ResponseFormat),
  }),
  defineTool({
    name: "PlayerGameStatsByWeek",
    description: "Player game statistics for one week.",
    path: "/{format}/PlayerGameStatsByWeek/{season}/{week}",
    inputSchema: z.object({ format: formatSchema, season: seasonSchema, week: weekSchema }),
    run: (i, c) => c.playerGameStatsByWeek(i.season, i.week, i.format as ResponseFormat),
  }),
  defineTool({
    name: "PlayerGameStatsByWeekDelta",
    description: "Player game statistics for one week limited to changes in the last X minutes.",
    path: "/{format}/PlayerGameStatsByWeekDelta/{season}/{week}/{minutes}",
    inputSchema: z.object({
      format: formatSchema,
      season: seasonSchema,
      week: weekSchema,
      minutes: minutesSchema,
    }),
    run: (i, c) => c.playerGameStatsByWeekDelta(i.season, i.week, i.minutes, i.format as ResponseFormat),
  }),
  defineTool({
    name: "PlayerGameStatsDelta",
    description: "Player game statistics changed in the last X minutes.",
    path: "/{format}/PlayerGameStatsDelta/{minutes}",
    inputSchema: z.object({ format: formatSchema, minutes: minutesSchema }),
    run: (i, c) => c.playerGameStatsDelta(i.minutes, i.format as ResponseFormat),
  }),
  defineTool({
    name: "FantasyPlayerOwnershipPercentagesSeasonLong",
    description: "Fantasy player ownership percentages for a season and week.",
    path: "/{format}/PlayerOwnership/{season}/{week}",
    inputSchema: z.object({ format: formatSchema, season: seasonSchema, week: weekSchema }),
    run: (i, c) => c.playerOwnership(i.season, i.week, i.format as ResponseFormat),
  }),
  defineTool({
    name: "PlayerSeasonRedZoneStatsInsideFive",
    description: "Player season red zone statistics inside the five yard line.",
    path: "/{format}/PlayerSeasonRedZoneInsideFiveStats/{season}",
    inputSchema: z.object({ format: formatSchema, season: seasonSchema }),
    run: (i, c) => c.playerSeasonRedZoneStatsInsideFive(i.season, i.format as ResponseFormat),
  }),
  defineTool({
    name: "PlayerSeasonRedZoneStatsInsideTen",
    description: "Player season red zone statistics inside the ten yard line.",
    path: "/{format}/PlayerSeasonRedZoneInsideTenStats/{season}",
    inputSchema: z.object({ format: formatSchema, season: seasonSchema }),
    run: (i, c) => c.playerSeasonRedZoneStatsInsideTen(i.season, i.format as ResponseFormat),
  }),
  defineTool({
    name: "PlayerSeasonRedZoneStats",
    description: "Player season red zone statistics.",
    path: "/{format}/PlayerSeasonRedZoneStats/{season}",
    inputSchema: z.object({ format: formatSchema, season: seasonSchema }),
    run: (i, c) => c.playerSeasonRedZoneStats(i.season, i.format as ResponseFormat),
  }),
  defineTool({
    name: "PlayerSeasonStats",
    description: "Player season statistics.",
    path: "/{format}/PlayerSeasonStats/{season}",
    inputSchema: z.object({ format: formatSchema, season: seasonSchema }),
    run: (i, c) => c.playerSeasonStats(i.season, i.format as ResponseFormat),
  }),
  defineTool({
    name: "PlayerSeasonStatsByPlayer",
    description: "Player season statistics for one player.",
    path: "/{format}/PlayerSeasonStatsByPlayerID/{season}/{playerid}",
    inputSchema: z.object({ format: formatSchema, season: seasonSchema, playerid: playerIdSchema }),
    run: (i, c) => c.playerSeasonStatsByPlayer(i.season, i.playerid, i.format as ResponseFormat),
  }),
  defineTool({
    name: "PlayerSeasonStatsByTeam",
    description: "Player season statistics for one team.",
    path: "/{format}/PlayerSeasonStatsByTeam/{season}/{team}",
    inputSchema: z.object({ format: formatSchema, season: seasonSchema, team: teamSchema }),
    run: (i, c) => c.playerSeasonStatsByTeam(i.season, i.team, i.format as ResponseFormat),
  }),
  defineTool({
    name: "PlayerSeasonThirdDownStats",
    description: "Player season third down statistics.",
    path: "/{format}/PlayerSeasonThirdDownStats/{season}",
    inputSchema: z.object({ format: formatSchema, season: seasonSchema }),
    run: (i, c) => c.playerSeasonThirdDownStats(i.season, i.format as ResponseFormat),
  }),
  defineTool({
    name: "PlayerDetailsByAvailable",
    description: "Player details for all available players.",
    path: "/{format}/Players",
    inputSchema: z.object({ format: formatSchema }),
    run: (i, c) => c.players(i.format as ResponseFormat),
  }),
  defineTool({
    name: "PlayerDetailsByTeam",
    description: "Player details for one team.",
    path: "/{format}/Players/{team}",
    inputSchema: z.object({ format: formatSchema, team: teamSchema }),
    run: (i, c) => c.playersByTeam(i.team, i.format as ResponseFormat),
  }),
  defineTool({
    name: "ProBowlers",
    description: "Pro bowl players for a season.",
    path: "/{format}/ProBowlers/{season}",
    inputSchema: z.object({ format: formatSchema, season: seasonSchema }),
    run: (i, c) => c.proBowlers(i.season, i.format as ResponseFormat),
  }),
  defineTool({
    name: "LegacyBoxScoresDeltaCurrentWeek",
    description: "Legacy box scores for the current week updated in the last X minutes.",
    path: "/{format}/RecentlyUpdatedBoxScores/{minutes}",
    inputSchema: z.object({ format: formatSchema, minutes: minutesSchema }),
    run: (i, c) => c.recentlyUpdatedBoxScores(i.minutes, i.format as ResponseFormat),
  }),
  defineTool({
    name: "PlayerDetailsByRookieDraftYear",
    description: "Player details for rookies of a draft year.",
    path: "/{format}/Rookies/{season}",
    inputSchema: z.object({ format: formatSchema, season: seasonSchema }),
    run: (i, c) => c.rookies(i.season, i.format as ResponseFormat),
  }),
  defineTool({
    name: "Schedule",
    description: "Game schedule for a specified season.",
    path: "/{format}/Schedules/{season}",
    inputSchema: z.object({ format: formatSchema, season: seasonSchema }),
    run: (i, c) => c.schedules(i.season, i.format as ResponseFormat),
  }),
  defineTool({
    name: "ScoresBySeason",
    description: "Game scores for a specified season.",
    path: "/{format}/Scores/{season}",
    inputSchema: z.object({ format: formatSchema, season: seasonSchema }),
    run: (i, c) => c.scores(i.season, i.format as ResponseFormat),
  }),
  defineTool({
    name: "ScoresByDate",
    description: "Game scores for a specified date.",
    path: "/{format}/ScoresByDate/{date}",
    inputSchema: z.object({ format: formatSchema, date: dateSchema }),
    run: (i, c) => c.scoresByDate(i.date, i.format as ResponseFormat),
  }),
  defineTool({
    name: "ScoresByWeek",
    description: "Game scores for a specified week of a season.",
    path: "/{format}/ScoresByWeek/{season}/{week}",
    inputSchema: z.object({ format: formatSchema, season: seasonSchema, week: weekSchema }),
    run: (i, c) => c.scoresByWeek(i.season, i.week, i.format as ResponseFormat),
  }),
  defineTool({
    name: "LeagueLeadersBySeason",
    description: "League leaders for a season filtered by position and sorted column.",
    path: "/{format}/SeasonLeagueLeaders/{season}/{position}/{column}",
    inputSchema: z.object({
      format: formatSchema,
      season: seasonSchema,
      position: positionSchema,
      column: columnSchema,
    }),
    run: (i, c) =>
      c.leagueLeadersBySeason(
        i.season,
        i.position as LeaderPosition,
        i.column as LeaderColumn,
        i.format as ResponseFormat
      ),
  }),
  defineTool({
    name: "BoxScoresVSimulation",
    description: "Simulated live box scores v3 for a given number of plays.",
    path: "/{format}/SimulatedBoxScoresV3/{numberofplays}",
    inputSchema: z.object({ format: formatSchema, numberofplays: numberOfPlaysSchema }),
    run: (i, c) => c.simulatedBoxScoresV3(i.numberofplays, i.format as ResponseFormat),
  }),
  defineTool({
    name: "ScoresByWeekSimulation",
    description: "Simulated live scores for a given number of plays.",
    path: "/{format}/SimulatedScores/{numberofplays}",
    inputSchema: z.object({ format: formatSchema, numberofplays: numberOfPlaysSchema }),
    run: (i, c) => c.simulatedScores(i.numberofplays, i.format as ResponseFormat),
  }),
  defineTool({
    name: "Stadiums",
    description: "All stadiums.",
    path: "/{format}/Stadiums",
    inputSchema: z.object({ format: formatSchema }),
    run: (i, c) => c.stadiums(i.format as ResponseFormat),
  }),
  defineTool({
    name: "Standings",
    description: "Standings for a season.",
    path: "/{format}/Standings/{season}",
    inputSchema: z.object({ format: formatSchema, season: seasonSchema }),
    run: (i, c) => c.standings(i.season, i.format as ResponseFormat),
  }),
  defineTool({
    name: "TeamGameStats",
    description: "Team game statistics for a season and week.",
    path: "/{format}/TeamGameStats/{season}/{week}",
    inputSchema: z.object({ format: formatSchema, season: seasonSchema, week: weekSchema }),
    run: (i, c) => c.teamGameStats(i.season, i.week, i.format as ResponseFormat),
  }),
  defineTool({
    name: "TeamGameLogsBySeason",
    description: "Game by game log of total team statistics.",
    path: "/{format}/TeamGameStatsBySeason/{season}/{teamid}/{numberofgames}",
    inputSchema: z.object({
      format: formatSchema,
      season: seasonSchema,
      teamid: teamIdSchema,
      numberofgames: numberOfGamesSchema,
    }),
    run: (i, c) => c.teamGameLogsBySeason(i.season, i.teamid, i.numberofgames, i.format as ResponseFormat),
  }),
  defineTool({
    name: "TeamSeasonStats",
    description: "Team season statistics.",
    path: "/{format}/TeamSeasonStats/{season}",
    inputSchema: z.object({ format: formatSchema, season: seasonSchema }),
    run: (i, c) => c.teamSeasonStats(i.season, i.format as ResponseFormat),
  }),
  defineTool({
    name: "TeamsActive",
    description: "All active teams.",
    path: "/{format}/Teams",
    inputSchema: z.object({ format: formatSchema }),
    run: (i, c) => c.teams(i.format as ResponseFormat),
  }),
  defineTool({
    name: "TeamsBySeason",
    description: "List of teams playing in a specified season.",
    path: "/{format}/Teams/{season}",
    inputSchema: z.object({ format: formatSchema, season: seasonSchema }),
    run: (i, c) => c.teamsBySeason(i.season, i.format as ResponseFormat),
  }),
  defineTool({
    name: "Timeframes",
    description: "Detailed information about past, present and future timeframes.",
    path: "/{format}/Timeframes/{type}",
    inputSchema: z.object({ format: formatSchema, type: timeframeTypeSchema }),
    run: (i, c) => c.timeframes(i.type as TimeframeType, i.format as ResponseFormat),
  }),
  defineTool({
    name: "SeasonUpcoming",
    description: "Year of the current or next upcoming NFL season.",
    path: "/{format}/UpcomingSeason",
    inputSchema: z.object({ format: formatSchema }),
    run: (i, c) => c.upcomingSeason(i.format as ResponseFormat),
  }),
  defineTool({
    name: "WeekUpcoming",
    description: "Number of the upcoming week of the NFL season.",
    path: "/{format}/UpcomingWeek",
    inputSchema: z.object({ format: formatSchema }),
    run: (i, c) => c.upcomingWeek(i.format as ResponseFormat),
  }),
];

/** Returns the tool registered under `name`, if any. */
export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

/** Invokes a tool by name with raw input, validating it against its Zod schema. */
export async function callTool(name: string, input: JsonObject, client?: NflStatsClient): Promise<unknown> {
  const tool = findTool(name);
  if (tool === undefined) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(input, client);
}

/** Lists the tools in MCP `tools/list` shape. */
export function listTools(): Array<{ name: string; description: string; inputSchema: z.ZodTypeAny }> {
  return MCP_TOOLS.map((tool) => ({
    name: tool.name,
    description: tool.description,
    inputSchema: tool.inputSchema,
  }));
}
