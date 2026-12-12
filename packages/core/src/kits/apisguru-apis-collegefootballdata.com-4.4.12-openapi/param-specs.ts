/**
 * Per-endpoint parameter vocabulary of the College Football Data API.
 *
 * One row per path lists the parameters of that operation with their kind and
 * bounds; the MCP input schemas are generated from this table, so no schema is
 * typed out by hand.
 */
import type { ParamSpec, ParamSpecs } from "./mcp";

/** Short helper: an integer parameter with an optional lower and upper bound. */
const int = (min?: number, max?: number, describe?: string): ParamSpec => ({
  kind: "int",
  min,
  max,
  describe,
});

/** Short helper: a free-form string parameter. */
const str = (describe?: string): ParamSpec => ({ kind: "string", describe });

/** Short helper: a boolean flag. */
const bool = (describe?: string): ParamSpec => ({ kind: "boolean", describe });

const year = int(1869, undefined, "Year filter");
const optYear = int(undefined, undefined, "Year filter");

/** Parameters shared by many endpoints, so each row stays one short line. */
const shared = {
  week: int(1, 16, "Week filter"),
  team: str("Team filter"),
  conference: str("Conference abbreviation filter"),
  seasonType: str("Season type filter (regular or postseason)"),
  classification: str("Division classification filter (fbs/fcs/ii/iii)"),
  excludeGarbageTime: bool("Filter to remove garbage time plays from calculations"),
} satisfies Record<string, ParamSpec>;

/** Parameter vocabulary of every operation, keyed by its path template. */
export const PARAM_SPECS: Readonly<Record<string, ParamSpecs>> = {
  "/calendar": { year },
  "/coaches": {
    firstName: str("First name filter"),
    lastName: str("Last name filter"),
    team: shared.team,
    year: optYear,
    minYear: int(undefined, undefined, "Minimum year filter (inclusive)"),
    maxYear: int(undefined, undefined, "Maximum year filter (inclusive)"),
  },
  "/conferences": {},
  "/draft/picks": {
    year: optYear,
    nflTeam: str("NFL team filter"),
    college: str("Player college filter"),
    conference: str("College conference abbreviation filter"),
    position: str("NFL position filter"),
  },
  "/draft/positions": {},
  "/draft/teams": {},
  "/drives": {
    seasonType: shared.seasonType,
    year: int(2001, undefined, "Year filter"),
    week: shared.week,
    team: shared.team,
    offense: str("Offensive team filter"),
    defense: str("Defensive team filter"),
    conference: shared.conference,
    offenseConference: str("Offensive conference filter"),
    defenseConference: str("Defensive conference filter"),
    classification: shared.classification,
  },
  "/game/box/advanced": { gameId: int(undefined, undefined, "Game id") },
  "/games": {
    year: int(1869, undefined, "Year/season filter for games"),
    week: shared.week,
    seasonType: shared.seasonType,
    team: shared.team,
    home: str("Home team filter"),
    away: str("Away team filter"),
    conference: shared.conference,
    division: str("Division classification filter (fbs/fcs/ii/iii)"),
    id: int(undefined, undefined, "Game id filter"),
  },
  "/games/media": {
    year: int(2001, undefined, "Year filter"),
    week: shared.week,
    seasonType: shared.seasonType,
    team: shared.team,
    conference: shared.conference,
    mediaType: str("Media type filter (tv, radio, web, ppv, or mobile)"),
    classification: shared.classification,
  },
  "/games/players": {
    year: int(2001, undefined, "Year/season filter for games"),
    week: shared.week,
    seasonType: shared.seasonType,
    team: shared.team,
    conference: shared.conference,
    category: str("Category filter (e.g. defensive)"),
    gameId: int(undefined, undefined, "Game id filter"),
  },
  "/games/teams": {
    year: int(2001, undefined, "Year/season filter for games"),
    week: shared.week,
    seasonType: shared.seasonType,
    team: shared.team,
    conference: shared.conference,
    gameId: int(undefined, undefined, "Game id filter"),
    classification: shared.classification,
  },
  "/games/weather": {
    gameId: int(undefined, undefined, "Game id filter (required if no year)"),
    year: int(2001, undefined, "Year filter (required if no game id)"),
    week: shared.week,
    seasonType: shared.seasonType,
    team: shared.team,
    conference: shared.conference,
    classification: shared.classification,
  },
  "/lines": {
    gameId: int(undefined, undefined, "Game id filter"),
    year: int(2013, undefined, "Year/season filter for games"),
    week: shared.week,
    seasonType: shared.seasonType,
    team: shared.team,
    home: str("Home team filter"),
    away: str("Away team filter"),
    conference: shared.conference,
  },
  "/live/plays": { id: int(undefined, undefined, "Game id") },
  "/metrics/wp": { gameId: int(undefined, undefined, "Game id filter") },
  "/metrics/wp/pregame": {
    year: optYear,
    week: shared.week,
    team: shared.team,
    seasonType: shared.seasonType,
  },
  "/play/stat/types": {},
  "/play/stats": {
    year: int(2013, undefined, "Year filter"),
    week: shared.week,
    team: shared.team,
    gameId: int(undefined, undefined, "Game id filter"),
    athleteId: int(undefined, undefined, "Athlete id filter"),
    statTypeId: int(undefined, undefined, "Stat type id filter"),
    seasonType: shared.seasonType,
    conference: shared.conference,
  },
  "/play/types": {},
  "/player/portal": { year },
  "/player/returning": { year: optYear, team: shared.team, conference: shared.conference },
  "/player/search": {
    searchTerm: str("Term to search on"),
    position: str("Position abbreviation filter"),
    team: shared.team,
    year: int(2001, undefined, "Year filter"),
  },
  "/player/usage": {
    year: int(2013, undefined, "Year filter"),
    team: shared.team,
    conference: shared.conference,
    position: str("Position abbreviation filter"),
    playerId: int(undefined, undefined, "Player id filter"),
    excludeGarbageTime: shared.excludeGarbageTime,
  },
  "/plays": {
    seasonType: shared.seasonType,
    year: int(2001, undefined, "Year filter"),
    week: int(1, 16, "Week filter"),
    team: shared.team,
    offense: str("Offensive team filter"),
    defense: str("Defensive team filter"),
    conference: shared.conference,
    offenseConference: str("Offensive conference filter"),
    defenseConference: str("Defensive conference filter"),
    playType: int(undefined, undefined, "Play type filter"),
    classification: shared.classification,
  },
  "/ppa/games": {
    year: int(2001, undefined, "Year filter"),
    week: shared.week,
    team: shared.team,
    conference: shared.conference,
    excludeGarbageTime: shared.excludeGarbageTime,
    seasonType: shared.seasonType,
  },
  "/ppa/players/games": {
    year: int(2013, undefined, "Year filter"),
    week: shared.week,
    team: shared.team,
    position: str("Position abbreviation filter"),
    playerId: int(undefined, undefined, "Player id filter"),
    threshold: str("Minimum play threshold filter"),
    excludeGarbageTime: shared.excludeGarbageTime,
    seasonType: shared.seasonType,
  },
  "/ppa/players/season": {
    year: int(2013, undefined, "Year filter"),
    team: shared.team,
    conference: shared.conference,
    position: str("Position abbreviation filter"),
    playerId: int(undefined, undefined, "Player id filter"),
    threshold: str("Minimum play threshold filter"),
    excludeGarbageTime: shared.excludeGarbageTime,
  },
  "/ppa/predicted": {
    down: int(1, 4, "Down filter"),
    distance: int(1, 99, "Distance filter"),
  },
  "/ppa/teams": {
    year: optYear,
    team: shared.team,
    conference: shared.conference,
    excludeGarbageTime: shared.excludeGarbageTime,
  },
  "/rankings": {
    year: int(1936, undefined, "Year/season filter for rankings"),
    week: shared.week,
    seasonType: shared.seasonType,
  },
  "/ratings/elo": {
    year: optYear,
    week: int(undefined, undefined, "Maximum week filter"),
    team: shared.team,
    conference: shared.conference,
  },
  "/ratings/sp": { year: int(1970, undefined, "Season filter"), team: shared.team },
  "/ratings/sp/conferences": {
    year: int(1970, undefined, "Season filter"),
    conference: shared.conference,
  },
  "/ratings/srs": {
    year: int(1897, undefined, "Season filter"),
    team: shared.team,
    conference: shared.conference,
  },
  "/records": { year: optYear, team: shared.team, conference: shared.conference },
  "/recruiting/groups": {
    startYear: int(2000, undefined, "Starting year"),
    endYear: int(2000, undefined, "Ending year"),
    team: shared.team,
    conference: shared.conference,
  },
  "/recruiting/players": {
    year: int(2000, undefined, "Recruiting class year"),
    classification: str("Type of recruit (HighSchool, JUCO, PrepSchool)"),
    position: str("Position abbreviation filter"),
    state: str("State or province abbreviation filter"),
    team: shared.team,
  },
  "/recruiting/teams": { year: int(2000, undefined, "Recruiting class year"), team: shared.team },
  "/roster": { team: str("Team name"), year: int(2009, undefined, "Season year") },
  "/scoreboard": { classification: shared.classification, conference: shared.conference },
  "/stats/categories": {},
  "/stats/game/advanced": {
    year: int(2001, undefined, "Year filter"),
    week: shared.week,
    team: shared.team,
    opponent: str("Opponent filter"),
    excludeGarbageTime: shared.excludeGarbageTime,
    seasonType: shared.seasonType,
  },
  "/stats/player/season": {
    year,
    team: shared.team,
    conference: shared.conference,
    startWeek: int(undefined, undefined, "Start week filter"),
    endWeek: int(undefined, undefined, "End week filter"),
    seasonType: shared.seasonType,
    category: str("Stat category filter (e.g. passing)"),
  },
  "/stats/season": {
    year: int(2001, undefined, "Year filter"),
    team: shared.team,
    conference: shared.conference,
    startWeek: int(1, 16, "Starting week filter"),
    endWeek: int(1, 16, "Ending week filter"),
  },
  "/stats/season/advanced": {
    year: int(2001, undefined, "Year filter"),
    team: shared.team,
    excludeGarbageTime: shared.excludeGarbageTime,
    startWeek: int(1, 16, "Starting week filter"),
    endWeek: int(1, 16, "Ending week filter"),
  },
  "/talent": { year: int(2015, undefined, "Year filter") },
  "/teams": { conference: shared.conference },
  "/teams/fbs": { year: optYear },
  "/teams/matchup": {
    team1: str("First team"),
    team2: str("Second team"),
    minYear: int(1869, undefined, "Minimum year"),
    maxYear: int(1869, undefined, "Maximum year"),
  },
  "/venues": {},
};

/** Parameters that must be present, beyond the path parameters of the template. */
export const REQUIRED_PARAMS: Readonly<Record<string, readonly string[]>> = {
  "/calendar": ["year"],
  "/drives": ["year"],
  "/games": ["year"],
  "/games/media": ["year"],
  "/games/players": ["year"],
  "/games/teams": ["year"],
  "/game/box/advanced": ["gameId"],
  "/live/plays": ["id"],
  "/metrics/wp": ["gameId"],
  "/player/portal": ["year"],
  "/player/search": ["searchTerm"],
  "/player/usage": ["year"],
  "/plays": ["year", "week"],
  "/ppa/games": ["year"],
  "/ppa/predicted": ["down", "distance"],
  "/rankings": ["year"],
  "/stats/player/season": ["year"],
  "/teams/matchup": ["team1", "team2"],
};

/** Parameter vocabulary of one path, empty for an unknown path. */
export function specsFor(path: string): ParamSpecs {
  return PARAM_SPECS[path] ?? {};
}

/** Names of the parameters of one path that must be present. */
export function requiredFor(path: string): readonly string[] {
  return REQUIRED_PARAMS[path] ?? [];
}
