/**
 * Endpoint table of the College Football Data OpenAPI surface.
 *
 * Every operation is one short row `[path, operationId]`; every operation of
 * the document is a `GET`. The SDK manifest and the MCP tool catalogue are both
 * derived from this table so the package never repeats an endpoint by hand.
 */

/** One OpenAPI operation exposed by the SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** One row of the endpoint table: `[path, operationId]`. */
export type EndpointRow = readonly [path: string, operationId: string];

/** 100% of the operations defined in the OpenAPI document. */
export const ENDPOINT_ROWS: readonly EndpointRow[] = [
  ["/calendar", "getCalendar"],
  ["/coaches", "getCoaches"],
  ["/conferences", "getConferences"],
  ["/draft/picks", "getDraftPicks"],
  ["/draft/positions", "getNFLPositions"],
  ["/draft/teams", "getNFLTeams"],
  ["/drives", "getDrives"],
  ["/game/box/advanced", "getAdvancedBoxScore"],
  ["/games", "getGames"],
  ["/games/media", "getGameMedia"],
  ["/games/players", "getPlayerGameStats"],
  ["/games/teams", "getTeamGameStats"],
  ["/games/weather", "getGameWeather"],
  ["/lines", "getLines"],
  ["/live/plays", "getLivePlays"],
  ["/metrics/wp", "getWinProbabilityData"],
  ["/metrics/wp/pregame", "getPregameWinProbabilities"],
  ["/play/stat/types", "getPlayStatTypes"],
  ["/play/stats", "getPlayStats"],
  ["/play/types", "getPlayTypes"],
  ["/player/portal", "getTransferPortal"],
  ["/player/returning", "getReturningProduction"],
  ["/player/search", "playerSearch"],
  ["/player/usage", "getPlayerUsage"],
  ["/plays", "getPlays"],
  ["/ppa/games", "getGamePPA"],
  ["/ppa/players/games", "getPlayerGamePPA"],
  ["/ppa/players/season", "getPlayerSeasonPPA"],
  ["/ppa/predicted", "getPredictedPoints"],
  ["/ppa/teams", "getTeamPPA"],
  ["/rankings", "getRankings"],
  ["/ratings/elo", "getEloRatings"],
  ["/ratings/sp", "getSPRatings"],
  ["/ratings/sp/conferences", "getConferenceSPRatings"],
  ["/ratings/srs", "getSRSRatings"],
  ["/records", "getTeamRecords"],
  ["/recruiting/groups", "getRecruitingGroups"],
  ["/recruiting/players", "getRecruitingPlayers"],
  ["/recruiting/teams", "getRecruitingTeams"],
  ["/roster", "getRoster"],
  ["/scoreboard", "getScoreboard"],
  ["/stats/categories", "getStatCategories"],
  ["/stats/game/advanced", "getAdvancedTeamGameStats"],
  ["/stats/player/season", "getPlayerSeasonStats"],
  ["/stats/season", "getTeamSeasonStats"],
  ["/stats/season/advanced", "getAdvancedTeamSeasonStats"],
  ["/talent", "getTalent"],
  ["/teams", "getTeams"],
  ["/teams/fbs", "getFbsTeams"],
  ["/teams/matchup", "getTeamMatchup"],
  ["/venues", "getVenues"],
];

/** The SDK manifest, expanded from {@link ENDPOINT_ROWS}. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ENDPOINT_ROWS.map(([path, operationId]) => ({
  method: "GET",
  path,
  operationId,
}));

/** Operation id to endpoint lookup, built once from the table. */
export const ENDPOINTS_BY_ID: ReadonlyMap<string, EndpointSpec> = new Map(
  SDK_ENDPOINTS.map((endpoint) => [endpoint.operationId, endpoint])
);

/** Path parameter names of a template, in template order. */
export function pathParamNames(template: string): string[] {
  const names: string[] = [];
  for (const match of template.matchAll(/\{([^}]+)\}/g)) {
    const name = match[1];
    if (name !== undefined) {
      names.push(name);
    }
  }
  return names;
}

/** `getRepository` becomes `get_repository`, the MCP tool naming convention. */
export function toolName(operationId: string): string {
  return operationId.replace(/([a-z0-9])([A-Z])/g, "$1_$2").toLowerCase();
}
