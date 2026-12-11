/**
 * Route table for the NFL v3 Stats API.
 *
 * Every operation is declared exactly once as one compact row
 * `[operationId, pathSuffix, sdkMethodName]`, so the endpoint manifest, the
 * client dispatcher and the MCP server all read from a single source of truth
 * instead of repeating 76 hand written wrappers.
 *
 * The shared `/{format}` prefix is stored once in {@link FORMAT} and prepended
 * on demand: repeating it in 76 rows would cost bytes in every bundle.
 */

/** One operation exposed by the SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** One row of {@link ROUTES}: `[operationId, pathSuffix, methodName]`. */
export type Route = readonly [operationId: string, pathSuffix: string, method: string];

/** Leading path segment shared by every operation of this API. */
export const FORMAT = "/{format}";

/**
 * Every operation in OpenAPI order, keyed by operation ID.
 *
 * The table is deliberately one short row per endpoint: it keeps the bundle
 * small and makes parity with the spec auditable at a glance.
 */
export const ROUTES = [
  ["LegacyBoxScoresActive", "/ActiveBoxScores", "activeBoxScores"],
  ["TeamsAll", "/AllTeams", "allTeams"],
  ["AreGamesInProgress", "/AreAnyGamesInProgress", "areGamesInProgress"],
  ["LegacyBoxScore", "/BoxScore/{season}/{week}/{hometeam}", "boxScore"],
  ["BoxScoreByScoreidV", "/BoxScoreByScoreIDV3/{scoreid}", "boxScoreByScoreId"],
  ["BoxScoreV", "/BoxScoreV3/{season}/{week}/{hometeam}", "boxScoreV3"],
  ["LegacyBoxScores", "/BoxScores/{season}/{week}", "boxScores"],
  ["LegacyBoxScoresDelta", "/BoxScoresDelta/{season}/{week}/{minutes}", "boxScoresDelta"],
  ["BoxScoresDeltaV", "/BoxScoresDeltaV3/{season}/{week}/{playerstoinclude}/{minutes}", "boxScoresDeltaV3"],
  ["ByeWeeks", "/Byes/{season}", "byeWeeks"],
  ["SeasonCurrent", "/CurrentSeason", "currentSeason"],
  ["WeekCurrent", "/CurrentWeek", "currentWeek"],
  ["DailyFantasyPlayers", "/DailyFantasyPlayers/{date}", "dailyFantasyPlayers"],
  ["DailyFantasyScoring", "/DailyFantasyPoints/{date}", "dailyFantasyPoints"],
  ["DfsSlatesByDate", "/DfsSlatesByDate/{date}", "dfsSlatesByDate"],
  ["DfsSlatesByWeek", "/DfsSlatesByWeek/{season}/{week}", "dfsSlatesByWeek"],
  ["FantasyDefenseGameStats", "/FantasyDefenseByGame/{season}/{week}", "fantasyDefenseByGame"],
  ["FantasyDefenseGameStatsByTeam", "/FantasyDefenseByGameByTeam/{season}/{week}/{team}", "fantasyDefenseByGameByTeam"],
  ["FantasyDefenseSeasonStats", "/FantasyDefenseBySeason/{season}", "fantasyDefenseBySeason"],
  ["FantasyDefenseSeasonStatsByTeam", "/FantasyDefenseBySeasonByTeam/{season}/{team}", "fantasyDefenseBySeasonByTeam"],
  ["FantasyPlayersWithAdp", "/FantasyPlayers", "fantasyPlayers"],
  ["IdpFantasyPlayersWithAdp", "/FantasyPlayersIDP", "idpFantasyPlayers"],
  ["LegacyBoxScoresFinal", "/FinalBoxScores", "finalBoxScores"],
  ["PlayerDetailsByFreeAgents", "/FreeAgents", "freeAgents"],
  ["LeagueLeadersByWeek", "/GameLeagueLeaders/{season}/{week}/{position}/{column}", "leagueLeadersByWeek"],
  ["GameStatsBySeasonDeprecatedUseTeamGameStatsInstead", "/GameStats/{season}", "gameStatsBySeason"],
  ["GameStatsByWeekDeprecatedUseTeamGameStatsInstead", "/GameStatsByWeek/{season}/{week}", "gameStatsByWeek"],
  ["Injuries", "/Injuries/{season}/{week}", "injuries"],
  ["InjuriesByTeam", "/Injuries/{season}/{week}/{team}", "injuriesByTeam"],
  ["SeasonLastCompleted", "/LastCompletedSeason", "lastCompletedSeason"],
  ["WeekLastCompleted", "/LastCompletedWeek", "lastCompletedWeek"],
  ["LegacyBoxScoresLive", "/LiveBoxScores", "liveBoxScores"],
  ["News", "/News", "news"],
  ["NewsByDate", "/NewsByDate/{date}", "newsByDate"],
  ["NewsByPlayer", "/NewsByPlayerID/{playerid}", "newsByPlayer"],
  ["NewsByTeam", "/NewsByTeam/{team}", "newsByTeam"],
  ["PlayerDetailsByPlayer", "/Player/{playerid}", "player"],
  ["PlayerGameRedZoneStatsInsideFive", "/PlayerGameRedZoneInsideFiveStats/{season}/{week}", "playerGameRedZoneStatsInsideFive"],
  ["PlayerGameRedZoneStatsInsideTen", "/PlayerGameRedZoneInsideTenStats/{season}/{week}", "playerGameRedZoneStatsInsideTen"],
  ["PlayerGameRedZoneStats", "/PlayerGameRedZoneStats/{season}/{week}", "playerGameRedZoneStats"],
  ["PlayerGameStatsByPlayer", "/PlayerGameStatsByPlayerID/{season}/{week}/{playerid}", "playerGameStatsByPlayer"],
  ["PlayerGameLogsBySeason", "/PlayerGameStatsBySeason/{season}/{playerid}/{numberofgames}", "playerGameLogsBySeason"],
  ["PlayerGameStatsByTeam", "/PlayerGameStatsByTeam/{season}/{week}/{team}", "playerGameStatsByTeam"],
  ["PlayerGameStatsByWeek", "/PlayerGameStatsByWeek/{season}/{week}", "playerGameStatsByWeek"],
  ["PlayerGameStatsByWeekDelta", "/PlayerGameStatsByWeekDelta/{season}/{week}/{minutes}", "playerGameStatsByWeekDelta"],
  ["PlayerGameStatsDelta", "/PlayerGameStatsDelta/{minutes}", "playerGameStatsDelta"],
  ["FantasyPlayerOwnershipPercentagesSeasonLong", "/PlayerOwnership/{season}/{week}", "playerOwnership"],
  ["PlayerSeasonRedZoneStatsInsideFive", "/PlayerSeasonRedZoneInsideFiveStats/{season}", "playerSeasonRedZoneStatsInsideFive"],
  ["PlayerSeasonRedZoneStatsInsideTen", "/PlayerSeasonRedZoneInsideTenStats/{season}", "playerSeasonRedZoneStatsInsideTen"],
  ["PlayerSeasonRedZoneStats", "/PlayerSeasonRedZoneStats/{season}", "playerSeasonRedZoneStats"],
  ["PlayerSeasonStats", "/PlayerSeasonStats/{season}", "playerSeasonStats"],
  ["PlayerSeasonStatsByPlayer", "/PlayerSeasonStatsByPlayerID/{season}/{playerid}", "playerSeasonStatsByPlayer"],
  ["PlayerSeasonStatsByTeam", "/PlayerSeasonStatsByTeam/{season}/{team}", "playerSeasonStatsByTeam"],
  ["PlayerSeasonThirdDownStats", "/PlayerSeasonThirdDownStats/{season}", "playerSeasonThirdDownStats"],
  ["PlayerDetailsByAvailable", "/Players", "players"],
  ["PlayerDetailsByTeam", "/Players/{team}", "playersByTeam"],
  ["ProBowlers", "/ProBowlers/{season}", "proBowlers"],
  ["LegacyBoxScoresDeltaCurrentWeek", "/RecentlyUpdatedBoxScores/{minutes}", "recentlyUpdatedBoxScores"],
  ["PlayerDetailsByRookieDraftYear", "/Rookies/{season}", "rookies"],
  ["Schedule", "/Schedules/{season}", "schedules"],
  ["ScoresBySeason", "/Scores/{season}", "scores"],
  ["ScoresByDate", "/ScoresByDate/{date}", "scoresByDate"],
  ["ScoresByWeek", "/ScoresByWeek/{season}/{week}", "scoresByWeek"],
  ["LeagueLeadersBySeason", "/SeasonLeagueLeaders/{season}/{position}/{column}", "leagueLeadersBySeason"],
  ["BoxScoresVSimulation", "/SimulatedBoxScoresV3/{numberofplays}", "simulatedBoxScoresV3"],
  ["ScoresByWeekSimulation", "/SimulatedScores/{numberofplays}", "simulatedScores"],
  ["Stadiums", "/Stadiums", "stadiums"],
  ["Standings", "/Standings/{season}", "standings"],
  ["TeamGameStats", "/TeamGameStats/{season}/{week}", "teamGameStats"],
  ["TeamGameLogsBySeason", "/TeamGameStatsBySeason/{season}/{teamid}/{numberofgames}", "teamGameLogsBySeason"],
  ["TeamSeasonStats", "/TeamSeasonStats/{season}", "teamSeasonStats"],
  ["TeamsActive", "/Teams", "teams"],
  ["TeamsBySeason", "/Teams/{season}", "teamsBySeason"],
  ["Timeframes", "/Timeframes/{type}", "timeframes"],
  ["SeasonUpcoming", "/UpcomingSeason", "upcomingSeason"],
  ["WeekUpcoming", "/UpcomingWeek", "upcomingWeek"],
] as const satisfies readonly Route[];

/** Method name of every route, as a literal union. */
export type RouteMethod = (typeof ROUTES)[number][2];

/** Every (method, path) pair exposed by this SDK, in OpenAPI order. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROUTES.map(([operationId, suffix]) => ({
  method: "GET",
  path: FORMAT + suffix,
  operationId,
}));

/** Resolves the OpenAPI path template for an operation ID. */
export function pathFor(operationId: string): string {
  for (const [id, suffix] of ROUTES) {
    if (id === operationId) {
      return FORMAT + suffix;
    }
  }
  throw new Error(`Unknown operation "${operationId}"`);
}

/**
 * Names of the path parameters of a template, in order, excluding `format`.
 *
 * `format` is always the first segment and is passed separately by every SDK
 * method, so it never takes part in positional argument mapping.
 */
export function pathParamNames(template: string): string[] {
  return [...template.matchAll(/\{([^}]+)\}/g)].map((match) => match[1] as string).filter((name) => name !== "format");
}
