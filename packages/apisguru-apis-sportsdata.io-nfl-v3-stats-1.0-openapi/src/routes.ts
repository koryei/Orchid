/**
 * Route table for the NFL v3 Stats API.
 *
 * Every operation is declared exactly once as `[operationId, path, method]`,
 * so the endpoint manifest, the client dispatch and the MCP server all read
 * from a single source of truth instead of repeating 76 path templates.
 */

/** One operation exposed by the SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** `[operationId, pathTemplate, sdkMethodName]` in OpenAPI order. */
export const ROUTES: readonly (readonly [string, string, string])[] = [
  ["LegacyBoxScoresActive", "/{format}/ActiveBoxScores", "activeBoxScores"],
  ["TeamsAll", "/{format}/AllTeams", "allTeams"],
  ["AreGamesInProgress", "/{format}/AreAnyGamesInProgress", "areGamesInProgress"],
  ["LegacyBoxScore", "/{format}/BoxScore/{season}/{week}/{hometeam}", "boxScore"],
  ["BoxScoreByScoreidV", "/{format}/BoxScoreByScoreIDV3/{scoreid}", "boxScoreByScoreId"],
  ["BoxScoreV", "/{format}/BoxScoreV3/{season}/{week}/{hometeam}", "boxScoreV3"],
  ["LegacyBoxScores", "/{format}/BoxScores/{season}/{week}", "boxScores"],
  ["LegacyBoxScoresDelta", "/{format}/BoxScoresDelta/{season}/{week}/{minutes}", "boxScoresDelta"],
  [
    "BoxScoresDeltaV",
    "/{format}/BoxScoresDeltaV3/{season}/{week}/{playerstoinclude}/{minutes}",
    "boxScoresDeltaV3",
  ],
  ["ByeWeeks", "/{format}/Byes/{season}", "byeWeeks"],
  ["SeasonCurrent", "/{format}/CurrentSeason", "currentSeason"],
  ["WeekCurrent", "/{format}/CurrentWeek", "currentWeek"],
  ["DailyFantasyPlayers", "/{format}/DailyFantasyPlayers/{date}", "dailyFantasyPlayers"],
  ["DailyFantasyScoring", "/{format}/DailyFantasyPoints/{date}", "dailyFantasyPoints"],
  ["DfsSlatesByDate", "/{format}/DfsSlatesByDate/{date}", "dfsSlatesByDate"],
  ["DfsSlatesByWeek", "/{format}/DfsSlatesByWeek/{season}/{week}", "dfsSlatesByWeek"],
  ["FantasyDefenseGameStats", "/{format}/FantasyDefenseByGame/{season}/{week}", "fantasyDefenseByGame"],
  [
    "FantasyDefenseGameStatsByTeam",
    "/{format}/FantasyDefenseByGameByTeam/{season}/{week}/{team}",
    "fantasyDefenseByGameByTeam",
  ],
  ["FantasyDefenseSeasonStats", "/{format}/FantasyDefenseBySeason/{season}", "fantasyDefenseBySeason"],
  [
    "FantasyDefenseSeasonStatsByTeam",
    "/{format}/FantasyDefenseBySeasonByTeam/{season}/{team}",
    "fantasyDefenseBySeasonByTeam",
  ],
  ["FantasyPlayersWithAdp", "/{format}/FantasyPlayers", "fantasyPlayers"],
  ["IdpFantasyPlayersWithAdp", "/{format}/FantasyPlayersIDP", "idpFantasyPlayers"],
  ["LegacyBoxScoresFinal", "/{format}/FinalBoxScores", "finalBoxScores"],
  ["PlayerDetailsByFreeAgents", "/{format}/FreeAgents", "freeAgents"],
  [
    "LeagueLeadersByWeek",
    "/{format}/GameLeagueLeaders/{season}/{week}/{position}/{column}",
    "leagueLeadersByWeek",
  ],
  [
    "GameStatsBySeasonDeprecatedUseTeamGameStatsInstead",
    "/{format}/GameStats/{season}",
    "gameStatsBySeason",
  ],
  [
    "GameStatsByWeekDeprecatedUseTeamGameStatsInstead",
    "/{format}/GameStatsByWeek/{season}/{week}",
    "gameStatsByWeek",
  ],
  ["Injuries", "/{format}/Injuries/{season}/{week}", "injuries"],
  ["InjuriesByTeam", "/{format}/Injuries/{season}/{week}/{team}", "injuriesByTeam"],
  ["SeasonLastCompleted", "/{format}/LastCompletedSeason", "lastCompletedSeason"],
  ["WeekLastCompleted", "/{format}/LastCompletedWeek", "lastCompletedWeek"],
  ["LegacyBoxScoresLive", "/{format}/LiveBoxScores", "liveBoxScores"],
  ["News", "/{format}/News", "news"],
  ["NewsByDate", "/{format}/NewsByDate/{date}", "newsByDate"],
  ["NewsByPlayer", "/{format}/NewsByPlayerID/{playerid}", "newsByPlayer"],
  ["NewsByTeam", "/{format}/NewsByTeam/{team}", "newsByTeam"],
  ["PlayerDetailsByPlayer", "/{format}/Player/{playerid}", "player"],
  [
    "PlayerGameRedZoneStatsInsideFive",
    "/{format}/PlayerGameRedZoneInsideFiveStats/{season}/{week}",
    "playerGameRedZoneStatsInsideFive",
  ],
  [
    "PlayerGameRedZoneStatsInsideTen",
    "/{format}/PlayerGameRedZoneInsideTenStats/{season}/{week}",
    "playerGameRedZoneStatsInsideTen",
  ],
  ["PlayerGameRedZoneStats", "/{format}/PlayerGameRedZoneStats/{season}/{week}", "playerGameRedZoneStats"],
  [
    "PlayerGameStatsByPlayer",
    "/{format}/PlayerGameStatsByPlayerID/{season}/{week}/{playerid}",
    "playerGameStatsByPlayer",
  ],
  [
    "PlayerGameLogsBySeason",
    "/{format}/PlayerGameStatsBySeason/{season}/{playerid}/{numberofgames}",
    "playerGameLogsBySeason",
  ],
  ["PlayerGameStatsByTeam", "/{format}/PlayerGameStatsByTeam/{season}/{week}/{team}", "playerGameStatsByTeam"],
  ["PlayerGameStatsByWeek", "/{format}/PlayerGameStatsByWeek/{season}/{week}", "playerGameStatsByWeek"],
  [
    "PlayerGameStatsByWeekDelta",
    "/{format}/PlayerGameStatsByWeekDelta/{season}/{week}/{minutes}",
    "playerGameStatsByWeekDelta",
  ],
  ["PlayerGameStatsDelta", "/{format}/PlayerGameStatsDelta/{minutes}", "playerGameStatsDelta"],
  [
    "FantasyPlayerOwnershipPercentagesSeasonLong",
    "/{format}/PlayerOwnership/{season}/{week}",
    "playerOwnership",
  ],
  [
    "PlayerSeasonRedZoneStatsInsideFive",
    "/{format}/PlayerSeasonRedZoneInsideFiveStats/{season}",
    "playerSeasonRedZoneStatsInsideFive",
  ],
  [
    "PlayerSeasonRedZoneStatsInsideTen",
    "/{format}/PlayerSeasonRedZoneInsideTenStats/{season}",
    "playerSeasonRedZoneStatsInsideTen",
  ],
  ["PlayerSeasonRedZoneStats", "/{format}/PlayerSeasonRedZoneStats/{season}", "playerSeasonRedZoneStats"],
  ["PlayerSeasonStats", "/{format}/PlayerSeasonStats/{season}", "playerSeasonStats"],
  [
    "PlayerSeasonStatsByPlayer",
    "/{format}/PlayerSeasonStatsByPlayerID/{season}/{playerid}",
    "playerSeasonStatsByPlayer",
  ],
  ["PlayerSeasonStatsByTeam", "/{format}/PlayerSeasonStatsByTeam/{season}/{team}", "playerSeasonStatsByTeam"],
  [
    "PlayerSeasonThirdDownStats",
    "/{format}/PlayerSeasonThirdDownStats/{season}",
    "playerSeasonThirdDownStats",
  ],
  ["PlayerDetailsByAvailable", "/{format}/Players", "players"],
  ["PlayerDetailsByTeam", "/{format}/Players/{team}", "playersByTeam"],
  ["ProBowlers", "/{format}/ProBowlers/{season}", "proBowlers"],
  [
    "LegacyBoxScoresDeltaCurrentWeek",
    "/{format}/RecentlyUpdatedBoxScores/{minutes}",
    "recentlyUpdatedBoxScores",
  ],
  ["PlayerDetailsByRookieDraftYear", "/{format}/Rookies/{season}", "rookies"],
  ["Schedule", "/{format}/Schedules/{season}", "schedules"],
  ["ScoresBySeason", "/{format}/Scores/{season}", "scores"],
  ["ScoresByDate", "/{format}/ScoresByDate/{date}", "scoresByDate"],
  ["ScoresByWeek", "/{format}/ScoresByWeek/{season}/{week}", "scoresByWeek"],
  [
    "LeagueLeadersBySeason",
    "/{format}/SeasonLeagueLeaders/{season}/{position}/{column}",
    "leagueLeadersBySeason",
  ],
  ["BoxScoresVSimulation", "/{format}/SimulatedBoxScoresV3/{numberofplays}", "simulatedBoxScoresV3"],
  ["ScoresByWeekSimulation", "/{format}/SimulatedScores/{numberofplays}", "simulatedScores"],
  ["Stadiums", "/{format}/Stadiums", "stadiums"],
  ["Standings", "/{format}/Standings/{season}", "standings"],
  ["TeamGameStats", "/{format}/TeamGameStats/{season}/{week}", "teamGameStats"],
  [
    "TeamGameLogsBySeason",
    "/{format}/TeamGameStatsBySeason/{season}/{teamid}/{numberofgames}",
    "teamGameLogsBySeason",
  ],
  ["TeamSeasonStats", "/{format}/TeamSeasonStats/{season}", "teamSeasonStats"],
  ["TeamsActive", "/{format}/Teams", "teams"],
  ["TeamsBySeason", "/{format}/Teams/{season}", "teamsBySeason"],
  ["Timeframes", "/{format}/Timeframes/{type}", "timeframes"],
  ["SeasonUpcoming", "/{format}/UpcomingSeason", "upcomingSeason"],
  ["WeekUpcoming", "/{format}/UpcomingWeek", "upcomingWeek"],
] as const;

/** Every (method, path) pair exposed by this SDK, in OpenAPI order. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROUTES.map(([operationId, path]) => ({
  method: "GET",
  path,
  operationId,
}));

const PATH_BY_OPERATION: Record<string, string> = {};
for (const [operationId, path] of ROUTES) {
  PATH_BY_OPERATION[operationId] = path;
}

/** Resolves the OpenAPI path template for an operation ID. */
export function pathFor(operationId: string): string {
  const path = PATH_BY_OPERATION[operationId];
  if (path === undefined) {
    throw new Error(`Unknown operation "${operationId}"`);
  }
  return path;
}

/** Names of the non-`format` path parameters of a template, in order. */
export function pathParamNames(template: string): string[] {
  const names: string[] = [];
  for (const match of template.matchAll(/\{([^}]+)\}/g)) {
    const name = match[1] as string;
    if (name !== "format") {
      names.push(name);
    }
  }
  return names;
}
