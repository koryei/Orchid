/**
 * Endpoint table of the PandaScore OpenAPI surface.
 *
 * Every operation is one short row `[method, path, operationId]`; the SDK
 * manifest and the MCP tool catalogue are both derived from this table so the
 * package never repeats an endpoint by hand.
 */

/** One OpenAPI operation exposed by the SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** One row of the endpoint table. */
export type EndpointRow = readonly [method: string, path: string, operationId: string];

/** 100% of the operations defined in the OpenAPI document. */
export const ENDPOINT_ROWS: readonly EndpointRow[] = [
  ["GET", "/additions", "get_additions"],
  ["GET", "/changes", "get_changes"],
  ["GET", "/deletions", "get_deletions"],
  ["GET", "/incidents", "get_incidents"],
  ["GET", "/leagues", "get_leagues"],
  ["GET", "/leagues/{league_id_or_slug}", "get_leagues_leagueIdOrSlug"],
  ["GET", "/leagues/{league_id_or_slug}/matches", "get_leagues_leagueIdOrSlug_matches"],
  ["GET", "/leagues/{league_id_or_slug}/matches/past", "get_leagues_leagueIdOrSlug_matches_past"],
  ["GET", "/leagues/{league_id_or_slug}/matches/running", "get_leagues_leagueIdOrSlug_matches_running"],
  ["GET", "/leagues/{league_id_or_slug}/matches/upcoming", "get_leagues_leagueIdOrSlug_matches_upcoming"],
  ["GET", "/leagues/{league_id_or_slug}/series", "get_leagues_leagueIdOrSlug_series"],
  ["GET", "/leagues/{league_id_or_slug}/tournaments", "get_leagues_leagueIdOrSlug_tournaments"],
  ["GET", "/lives", "get_lives"],
  ["GET", "/matches", "get_matches"],
  ["GET", "/matches/past", "get_matches_past"],
  ["GET", "/matches/running", "get_matches_running"],
  ["GET", "/matches/upcoming", "get_matches_upcoming"],
  ["GET", "/matches/{match_id_or_slug}", "get_matches_matchIdOrSlug"],
  ["GET", "/matches/{match_id_or_slug}/opponents", "get_matches_matchIdOrSlug_opponents"],
  ["GET", "/players", "get_players"],
  ["GET", "/players/{player_id_or_slug}", "get_players_playerIdOrSlug"],
  ["GET", "/players/{player_id_or_slug}/matches", "get_players_playerIdOrSlug_matches"],
  ["GET", "/series", "get_series"],
  ["GET", "/series/past", "get_series_past"],
  ["GET", "/series/running", "get_series_running"],
  ["GET", "/series/upcoming", "get_series_upcoming"],
  ["GET", "/series/{serie_id_or_slug}", "get_series_serieIdOrSlug"],
  ["GET", "/series/{serie_id_or_slug}/matches", "get_series_serieIdOrSlug_matches"],
  ["GET", "/series/{serie_id_or_slug}/matches/past", "get_series_serieIdOrSlug_matches_past"],
  ["GET", "/series/{serie_id_or_slug}/matches/running", "get_series_serieIdOrSlug_matches_running"],
  ["GET", "/series/{serie_id_or_slug}/matches/upcoming", "get_series_serieIdOrSlug_matches_upcoming"],
  ["GET", "/series/{serie_id_or_slug}/players", "get_series_serieIdOrSlug_players"],
  ["GET", "/series/{serie_id_or_slug}/tournaments", "get_series_serieIdOrSlug_tournaments"],
  ["GET", "/teams", "get_teams"],
  ["GET", "/teams/{team_id_or_slug}", "get_teams_teamIdOrSlug"],
  ["GET", "/teams/{team_id_or_slug}/leagues", "get_teams_teamIdOrSlug_leagues"],
  ["GET", "/teams/{team_id_or_slug}/matches", "get_teams_teamIdOrSlug_matches"],
  ["GET", "/teams/{team_id_or_slug}/series", "get_teams_teamIdOrSlug_series"],
  ["GET", "/teams/{team_id_or_slug}/tournaments", "get_teams_teamIdOrSlug_tournaments"],
  ["GET", "/tournaments", "get_tournaments"],
  ["GET", "/tournaments/past", "get_tournaments_past"],
  ["GET", "/tournaments/running", "get_tournaments_running"],
  ["GET", "/tournaments/upcoming", "get_tournaments_upcoming"],
  ["GET", "/tournaments/{tournament_id_or_slug}", "get_tournaments_tournamentIdOrSlug"],
  ["GET", "/tournaments/{tournament_id_or_slug}/brackets", "get_tournaments_tournamentIdOrSlug_brackets"],
  ["GET", "/tournaments/{tournament_id_or_slug}/matches", "get_tournaments_tournamentIdOrSlug_matches"],
  ["GET", "/tournaments/{tournament_id_or_slug}/players", "get_tournaments_tournamentIdOrSlug_players"],
  ["GET", "/tournaments/{tournament_id_or_slug}/rosters", "get_tournaments_tournamentIdOrSlug_rosters"],
  ["GET", "/tournaments/{tournament_id_or_slug}/standings", "get_tournaments_tournamentIdOrSlug_standings"],
  ["GET", "/tournaments/{tournament_id_or_slug}/teams", "get_tournaments_tournamentIdOrSlug_teams"],
  ["GET", "/videogames", "get_videogames"],
  ["GET", "/videogames/{videogame_id_or_slug}", "get_videogames_videogameIdOrSlug"],
  ["GET", "/videogames/{videogame_id_or_slug}/leagues", "get_videogames_videogameIdOrSlug_leagues"],
  ["GET", "/videogames/{videogame_id_or_slug}/series", "get_videogames_videogameIdOrSlug_series"],
  ["GET", "/videogames/{videogame_id_or_slug}/tournaments", "get_videogames_videogameIdOrSlug_tournaments"],
  ["GET", "/videogames/{videogame_id_or_slug}/versions", "get_videogames_videogameIdOrSlug_versions"],
];

/** The SDK manifest, expanded from {@link ENDPOINT_ROWS}. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ENDPOINT_ROWS.map(
  ([method, path, operationId]) => ({ method, path, operationId })
);
