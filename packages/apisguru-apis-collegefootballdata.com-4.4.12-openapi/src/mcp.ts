import { z } from "zod";
import { ApiError, OrchidClient, type ClientOptions } from "./client";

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

/** Semantic MCP server exposing every operation of the College Football Data API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-collegefootballdata.com-4.4.12-openapi";
const SERVER_VERSION = "4.4.12";

const year = z.number().int().describe("Year filter");
const optYear = z.number().int().optional().describe("Year filter");
const week = z.number().int().min(1).max(16).optional().describe("Week filter");
const team = z.string().optional().describe("Team filter");
const conference = z.string().optional().describe("Conference abbreviation filter");
const seasonType = z.string().optional().describe("Season type filter (regular or postseason)");
const classification = z
  .string()
  .optional()
  .describe("Division classification filter (fbs/fcs/ii/iii)");
const excludeGarbageTime = z
  .boolean()
  .optional()
  .describe("Filter to remove garbage time plays from calculations");

function textResult(data: unknown): McpToolResult {
  let text: string;
  if (typeof data === "string") {
    text = data;
  } else if (data === undefined) {
    text = "";
  } else {
    text = JSON.stringify(data);
  }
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

async function run<Schema extends z.ZodTypeAny, Out>(
  schema: Schema,
  input: unknown,
  execute: (parsed: z.infer<Schema>) => Promise<Out>
): Promise<McpToolResult> {
  let parsed: z.infer<Schema>;
  try {
    parsed = schema.parse(input);
  } catch (error) {
    return errorResult(error);
  }
  try {
    return textResult(await execute(parsed));
  } catch (error) {
    return errorResult(error);
  }
}

interface GetToolDef<Schema extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly operationId: string;
  readonly path: string;
  readonly schema: Schema;
  readonly invoke: (parsed: z.infer<Schema>) => Promise<unknown>;
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  const get = <Schema extends z.ZodTypeAny>(def: GetToolDef<Schema>): McpTool<Schema> => ({
    name: def.name,
    description: def.description,
    method: "GET",
    path: def.path,
    operationId: def.operationId,
    inputSchema: def.schema,
    handler: (input) => run(def.schema, input, def.invoke),
  });

  return [
    get({
      name: "get_calendar",
      description:
        "Get the season calendar of weeks (first/last game start, season type) for a given year from GET /calendar.",
      operationId: "getCalendar",
      path: "/calendar",
      schema: z.object({ year }).strict(),
      invoke: (p) => client.getCalendar({ year: p.year }),
    }),
    get({
      name: "get_coaches",
      description:
        "Coaching records and season-by-season history with optional name, team and year-range filters from GET /coaches.",
      operationId: "getCoaches",
      path: "/coaches",
      schema: z
        .object({
          firstName: z.string().optional().describe("First name filter"),
          lastName: z.string().optional().describe("Last name filter"),
          team,
          year: optYear,
          minYear: z.number().int().optional().describe("Minimum year filter (inclusive)"),
          maxYear: z.number().int().optional().describe("Maximum year filter (inclusive)"),
        })
        .strict(),
      invoke: (p) =>
        client.getCoaches({
          firstName: p.firstName,
          lastName: p.lastName,
          team: p.team,
          year: p.year,
          minYear: p.minYear,
          maxYear: p.maxYear,
        }),
    }),
    get({
      name: "get_conferences",
      description:
        "List every conference with abbreviation, short name and classification from GET /conferences.",
      operationId: "getConferences",
      path: "/conferences",
      schema: z.object({}).strict(),
      invoke: () => client.getConferences(),
    }),
    get({
      name: "get_draft_picks",
      description:
        "List NFL Draft picks with optional year, NFL team, college, conference and position filters from GET /draft/picks.",
      operationId: "getDraftPicks",
      path: "/draft/picks",
      schema: z
        .object({
          year: optYear,
          nflTeam: z.string().optional().describe("NFL team filter"),
          college: z.string().optional().describe("Player college filter"),
          conference: z.string().optional().describe("College conference abbreviation filter"),
          position: z.string().optional().describe("NFL position filter"),
        })
        .strict(),
      invoke: (p) =>
        client.getDraftPicks({
          year: p.year,
          nflTeam: p.nflTeam,
          college: p.college,
          conference: p.conference,
          position: p.position,
        }),
    }),
    get({
      name: "get_nfl_positions",
      description: "List every NFL position with its name and abbreviation from GET /draft/positions.",
      operationId: "getNFLPositions",
      path: "/draft/positions",
      schema: z.object({}).strict(),
      invoke: () => client.getNFLPositions(),
    }),
    get({
      name: "get_nfl_teams",
      description: "List every NFL team with location, nickname, display name and logo from GET /draft/teams.",
      operationId: "getNFLTeams",
      path: "/draft/teams",
      schema: z.object({}).strict(),
      invoke: () => client.getNFLTeams(),
    }),
    get({
      name: "get_drives",
      description:
        "Drive data and results for a season, filterable by week, team, offense/defense and conference from GET /drives.",
      operationId: "getDrives",
      path: "/drives",
      schema: z
        .object({
          seasonType,
          year: z.number().int().min(2001).describe("Year filter"),
          week,
          team,
          offense: z.string().optional().describe("Offensive team filter"),
          defense: z.string().optional().describe("Defensive team filter"),
          conference,
          offenseConference: z.string().optional().describe("Offensive conference filter"),
          defenseConference: z.string().optional().describe("Defensive conference filter"),
          classification,
        })
        .strict(),
      invoke: (p) =>
        client.getDrives({
          seasonType: p.seasonType,
          year: p.year,
          week: p.week,
          team: p.team,
          offense: p.offense,
          defense: p.defense,
          conference: p.conference,
          offenseConference: p.offenseConference,
          defenseConference: p.defenseConference,
          classification: p.classification,
        }),
    }),
    get({
      name: "get_advanced_box_score",
      description:
        "Advanced box score data (player and team PPA, usage, explosiveness, havoc) for a single game from GET /game/box/advanced.",
      operationId: "getAdvancedBoxScore",
      path: "/game/box/advanced",
      schema: z.object({ gameId: z.number().int().describe("Game id") }).strict(),
      invoke: (p) => client.getAdvancedBoxScore({ gameId: p.gameId }),
    }),
    get({
      name: "get_games",
      description:
        "Games and results for a season, filterable by week, season type, team, home/away, conference, division and game id from GET /games.",
      operationId: "getGames",
      path: "/games",
      schema: z
        .object({
          year: z.number().int().min(1869).describe("Year/season filter for games"),
          week,
          seasonType,
          team,
          home: z.string().optional().describe("Home team filter"),
          away: z.string().optional().describe("Away team filter"),
          conference,
          division: z.string().optional().describe("Division classification filter (fbs/fcs/ii/iii)"),
          id: z.number().int().optional().describe("Game id filter"),
        })
        .strict(),
      invoke: (p) =>
        client.getGames({
          year: p.year,
          week: p.week,
          seasonType: p.seasonType,
          team: p.team,
          home: p.home,
          away: p.away,
          conference: p.conference,
          division: p.division,
          id: p.id,
        }),
    }),
    get({
      name: "get_game_media",
      description:
        "Game media information (TV, radio, web, PPV, mobile) and schedules from GET /games/media.",
      operationId: "getGameMedia",
      path: "/games/media",
      schema: z
        .object({
          year: z.number().int().min(2001).describe("Year filter"),
          week,
          seasonType,
          team,
          conference,
          mediaType: z
            .string()
            .optional()
            .describe("Media type filter (tv, radio, web, ppv, or mobile)"),
          classification,
        })
        .strict(),
      invoke: (p) =>
        client.getGameMedia({
          year: p.year,
          week: p.week,
          seasonType: p.seasonType,
          team: p.team,
          conference: p.conference,
          mediaType: p.mediaType,
          classification: p.classification,
        }),
    }),
    get({
      name: "get_player_game_stats",
      description:
        "Player statistics broken down by game, filterable by team, conference, stat category and game id from GET /games/players.",
      operationId: "getPlayerGameStats",
      path: "/games/players",
      schema: z
        .object({
          year: z.number().int().min(2001).describe("Year/season filter for games"),
          week,
          seasonType,
          team,
          conference,
          category: z.string().optional().describe("Category filter (e.g. defensive)"),
          gameId: z.number().int().optional().describe("Game id filter"),
        })
        .strict(),
      invoke: (p) =>
        client.getPlayerGameStats({
          year: p.year,
          week: p.week,
          seasonType: p.seasonType,
          team: p.team,
          conference: p.conference,
          category: p.category,
          gameId: p.gameId,
        }),
    }),
    get({
      name: "get_team_game_stats",
      description:
        "Team statistics broken down by game, filterable by team, conference, game id and classification from GET /games/teams.",
      operationId: "getTeamGameStats",
      path: "/games/teams",
      schema: z
        .object({
          year: z.number().int().min(2001).describe("Year/season filter for games"),
          week,
          seasonType,
          team,
          conference,
          gameId: z.number().int().optional().describe("Game id filter"),
          classification,
        })
        .strict(),
      invoke: (p) =>
        client.getTeamGameStats({
          year: p.year,
          week: p.week,
          seasonType: p.seasonType,
          team: p.team,
          conference: p.conference,
          gameId: p.gameId,
          classification: p.classification,
        }),
    }),
    get({
      name: "get_game_weather",
      description:
        "Weather information for the hour of kickoff, filterable by game id, year, week, team and conference from GET /games/weather.",
      operationId: "getGameWeather",
      path: "/games/weather",
      schema: z
        .object({
          gameId: z.number().int().optional().describe("Game id filter (required if no year)"),
          year: z.number().int().min(2001).optional().describe("Year filter (required if no game id)"),
          week,
          seasonType,
          team,
          conference,
          classification,
        })
        .strict(),
      invoke: (p) =>
        client.getGameWeather({
          gameId: p.gameId,
          year: p.year,
          week: p.week,
          seasonType: p.seasonType,
          team: p.team,
          conference: p.conference,
          classification: p.classification,
        }),
    }),
    get({
      name: "get_lines",
      description:
        "Closing betting lines (spread, moneyline, over/under) per provider, filterable by game id, year, week, team, home/away and conference from GET /lines.",
      operationId: "getLines",
      path: "/lines",
      schema: z
        .object({
          gameId: z.number().int().optional().describe("Game id filter"),
          year: z.number().int().min(2013).optional().describe("Year/season filter for games"),
          week,
          seasonType,
          team,
          home: z.string().optional().describe("Home team filter"),
          away: z.string().optional().describe("Away team filter"),
          conference,
        })
        .strict(),
      invoke: (p) =>
        client.getLines({
          gameId: p.gameId,
          year: p.year,
          week: p.week,
          seasonType: p.seasonType,
          team: p.team,
          home: p.home,
          away: p.away,
          conference: p.conference,
        }),
    }),
    get({
      name: "get_live_plays",
      description:
        "Live metrics and play-by-play for an in-progress game, including drives, team EPA splits and clock state, from GET /live/plays.",
      operationId: "getLivePlays",
      path: "/live/plays",
      schema: z.object({ id: z.number().int().describe("Game id") }).strict(),
      invoke: (p) => client.getLivePlays({ id: p.id }),
    }),
    get({
      name: "get_win_probability_data",
      description: "Win probability chart data for every play of a game from GET /metrics/wp.",
      operationId: "getWinProbabilityData",
      path: "/metrics/wp",
      schema: z.object({ gameId: z.number().int().describe("Game id filter") }).strict(),
      invoke: (p) => client.getWinProbabilityData({ gameId: p.gameId }),
    }),
    get({
      name: "get_pregame_win_probabilities",
      description:
        "Pregame win probabilities with spread, filterable by year, week, team and season type, from GET /metrics/wp/pregame.",
      operationId: "getPregameWinProbabilities",
      path: "/metrics/wp/pregame",
      schema: z.object({ year: optYear, week, team, seasonType }).strict(),
      invoke: (p) =>
        client.getPregameWinProbabilities({
          year: p.year,
          week: p.week,
          team: p.team,
          seasonType: p.seasonType,
        }),
    }),
    get({
      name: "get_play_stat_types",
      description: "List the types of player play statistics from GET /play/stat/types.",
      operationId: "getPlayStatTypes",
      path: "/play/stat/types",
      schema: z.object({}).strict(),
      invoke: () => client.getPlayStatTypes(),
    }),
    get({
      name: "get_play_stats",
      description:
        "Player statistics associated by play (limit 1000), filterable by year, week, team, game, athlete, stat type, season type and conference from GET /play/stats.",
      operationId: "getPlayStats",
      path: "/play/stats",
      schema: z
        .object({
          year: z.number().int().min(2013).optional().describe("Year filter"),
          week,
          team,
          gameId: z.number().int().optional().describe("Game id filter"),
          athleteId: z.number().int().optional().describe("Athlete id filter"),
          statTypeId: z.number().int().optional().describe("Stat type id filter"),
          seasonType,
          conference,
        })
        .strict(),
      invoke: (p) =>
        client.getPlayStats({
          year: p.year,
          week: p.week,
          team: p.team,
          gameId: p.gameId,
          athleteId: p.athleteId,
          statTypeId: p.statTypeId,
          seasonType: p.seasonType,
          conference: p.conference,
        }),
    }),
    get({
      name: "get_play_types",
      description: "List every play type with its id, text and abbreviation from GET /play/types.",
      operationId: "getPlayTypes",
      path: "/play/types",
      schema: z.object({}).strict(),
      invoke: () => client.getPlayTypes(),
    }),
    get({
      name: "get_transfer_portal",
      description:
        "Transfer portal entries for a season with origin, destination, position, stars, rating and transfer date from GET /player/portal.",
      operationId: "getTransferPortal",
      path: "/player/portal",
      schema: z.object({ year }).strict(),
      invoke: (p) => client.getTransferPortal({ year: p.year }),
    }),
    get({
      name: "get_returning_production",
      description:
        "Team returning production metrics (usage and PPA percentages) filterable by year, team and conference from GET /player/returning.",
      operationId: "getReturningProduction",
      path: "/player/returning",
      schema: z.object({ year: optYear, team, conference }).strict(),
      invoke: (p) =>
        client.getReturningProduction({ year: p.year, team: p.team, conference: p.conference }),
    }),
    get({
      name: "player_search",
      description:
        "Search for players by name term, optionally filtered by position, team and year, from GET /player/search.",
      operationId: "playerSearch",
      path: "/player/search",
      schema: z
        .object({
          searchTerm: z.string().min(1).describe("Term to search on"),
          position: z.string().optional().describe("Position abbreviation filter"),
          team,
          year: z.number().int().min(2001).optional().describe("Year filter"),
        })
        .strict(),
      invoke: (p) =>
        client.playerSearch({
          searchTerm: p.searchTerm,
          position: p.position,
          team: p.team,
          year: p.year,
        }),
    }),
    get({
      name: "get_player_usage",
      description:
        "Player usage metrics broken down by season, filterable by team, conference, position, player id and garbage time from GET /player/usage.",
      operationId: "getPlayerUsage",
      path: "/player/usage",
      schema: z
        .object({
          year: z.number().int().min(2013).describe("Year filter"),
          team,
          conference,
          position: z.string().optional().describe("Position abbreviation filter"),
          playerId: z.number().int().optional().describe("Player id filter"),
          excludeGarbageTime,
        })
        .strict(),
      invoke: (p) =>
        client.getPlayerUsage({
          year: p.year,
          team: p.team,
          conference: p.conference,
          position: p.position,
          playerId: p.playerId,
          excludeGarbageTime: p.excludeGarbageTime,
        }),
    }),
    get({
      name: "get_plays",
      description:
        "Play-by-play data for a season and week, filterable by team, offense/defense, conference, play type and classification from GET /plays.",
      operationId: "getPlays",
      path: "/plays",
      schema: z
        .object({
          seasonType,
          year: z.number().int().min(2001).describe("Year filter"),
          week: z.number().int().min(1).max(16).describe("Week filter"),
          team,
          offense: z.string().optional().describe("Offensive team filter"),
          defense: z.string().optional().describe("Defensive team filter"),
          conference,
          offenseConference: z.string().optional().describe("Offensive conference filter"),
          defenseConference: z.string().optional().describe("Defensive conference filter"),
          playType: z.number().int().optional().describe("Play type filter"),
          classification,
        })
        .strict(),
      invoke: (p) =>
        client.getPlays({
          seasonType: p.seasonType,
          year: p.year,
          week: p.week,
          team: p.team,
          offense: p.offense,
          defense: p.defense,
          conference: p.conference,
          offenseConference: p.offenseConference,
          defenseConference: p.defenseConference,
          playType: p.playType,
          classification: p.classification,
        }),
    }),
    get({
      name: "get_game_ppa",
      description:
        "Team Predicted Points Added (PPA/EPA) by game, filterable by year, week, team, conference and garbage time from GET /ppa/games.",
      operationId: "getGamePPA",
      path: "/ppa/games",
      schema: z
        .object({
          year: z.number().int().min(2001).describe("Year filter"),
          week,
          team,
          conference,
          excludeGarbageTime,
          seasonType,
        })
        .strict(),
      invoke: (p) =>
        client.getGamePPA({
          year: p.year,
          week: p.week,
          team: p.team,
          conference: p.conference,
          excludeGarbageTime: p.excludeGarbageTime,
          seasonType: p.seasonType,
        }),
    }),
    get({
      name: "get_player_game_ppa",
      description:
        "Player Predicted Points Added (PPA/EPA) broken down by game, filterable by year, week, team, position, player id and threshold from GET /ppa/players/games.",
      operationId: "getPlayerGamePPA",
      path: "/ppa/players/games",
      schema: z
        .object({
          year: z.number().int().min(2013).optional().describe("Year filter"),
          week,
          team,
          position: z.string().optional().describe("Position abbreviation filter"),
          playerId: z.number().int().optional().describe("Player id filter"),
          threshold: z.string().optional().describe("Minimum play threshold filter"),
          excludeGarbageTime,
          seasonType,
        })
        .strict(),
      invoke: (p) =>
        client.getPlayerGamePPA({
          year: p.year,
          week: p.week,
          team: p.team,
          position: p.position,
          playerId: p.playerId,
          threshold: p.threshold,
          excludeGarbageTime: p.excludeGarbageTime,
          seasonType: p.seasonType,
        }),
    }),
    get({
      name: "get_player_season_ppa",
      description:
        "Player Predicted Points Added (PPA/EPA) broken down by season, filterable by year, team, conference, position, player id and threshold from GET /ppa/players/season.",
      operationId: "getPlayerSeasonPPA",
      path: "/ppa/players/season",
      schema: z
        .object({
          year: z.number().int().min(2013).optional().describe("Year filter"),
          team,
          conference,
          position: z.string().optional().describe("Position abbreviation filter"),
          playerId: z.number().int().optional().describe("Player id filter"),
          threshold: z.string().optional().describe("Minimum play threshold filter"),
          excludeGarbageTime,
        })
        .strict(),
      invoke: (p) =>
        client.getPlayerSeasonPPA({
          year: p.year,
          team: p.team,
          conference: p.conference,
          position: p.position,
          playerId: p.playerId,
          threshold: p.threshold,
          excludeGarbageTime: p.excludeGarbageTime,
        }),
    }),
    get({
      name: "get_predicted_points",
      description:
        "Predicted Points (Expected Points) for a down and distance from GET /ppa/predicted.",
      operationId: "getPredictedPoints",
      path: "/ppa/predicted",
      schema: z
        .object({
          down: z.number().int().min(1).max(4).describe("Down filter"),
          distance: z.number().int().min(1).max(99).describe("Distance filter"),
        })
        .strict(),
      invoke: (p) => client.getPredictedPoints({ down: p.down, distance: p.distance }),
    }),
    get({
      name: "get_team_ppa",
      description:
        "Team Predicted Points Added (PPA/EPA) data by season, filterable by year, team, conference and garbage time from GET /ppa/teams.",
      operationId: "getTeamPPA",
      path: "/ppa/teams",
      schema: z.object({ year: optYear, team, conference, excludeGarbageTime }).strict(),
      invoke: (p) =>
        client.getTeamPPA({
          year: p.year,
          team: p.team,
          conference: p.conference,
          excludeGarbageTime: p.excludeGarbageTime,
        }),
    }),
    get({
      name: "get_rankings",
      description:
        "Historical polls and rankings for a season, optionally filtered by week and season type, from GET /rankings.",
      operationId: "getRankings",
      path: "/rankings",
      schema: z
        .object({
          year: z.number().int().min(1936).describe("Year/season filter for rankings"),
          week,
          seasonType,
        })
        .strict(),
      invoke: (p) => client.getRankings({ year: p.year, week: p.week, seasonType: p.seasonType }),
    }),
    get({
      name: "get_elo_ratings",
      description:
        "Historical Elo ratings, filterable by season, maximum week, team and conference, from GET /ratings/elo.",
      operationId: "getEloRatings",
      path: "/ratings/elo",
      schema: z
        .object({
          year: optYear,
          week: z.number().int().optional().describe("Maximum week filter"),
          team,
          conference,
        })
        .strict(),
      invoke: (p) =>
        client.getEloRatings({
          year: p.year,
          week: p.week,
          team: p.team,
          conference: p.conference,
        }),
    }),
    get({
      name: "get_sp_ratings",
      description:
        "Historical SP+ ratings for teams, filterable by season and team, from GET /ratings/sp.",
      operationId: "getSPRatings",
      path: "/ratings/sp",
      schema: z
        .object({
          year: z.number().int().min(1970).optional().describe("Season filter"),
          team,
        })
        .strict(),
      invoke: (p) => client.getSPRatings({ year: p.year, team: p.team }),
    }),
    get({
      name: "get_conference_sp_ratings",
      description:
        "Average SP+ historical rating data by conference, filterable by season and conference, from GET /ratings/sp/conferences.",
      operationId: "getConferenceSPRatings",
      path: "/ratings/sp/conferences",
      schema: z
        .object({ year: z.number().int().min(1970).optional().describe("Season filter"), conference })
        .strict(),
      invoke: (p) => client.getConferenceSPRatings({ year: p.year, conference: p.conference }),
    }),
    get({
      name: "get_srs_ratings",
      description:
        "Historical SRS ratings, filterable by season, team and conference, from GET /ratings/srs.",
      operationId: "getSRSRatings",
      path: "/ratings/srs",
      schema: z
        .object({
          year: z.number().int().min(1897).optional().describe("Season filter"),
          team,
          conference,
        })
        .strict(),
      invoke: (p) =>
        client.getSRSRatings({ year: p.year, team: p.team, conference: p.conference }),
    }),
    get({
      name: "get_team_records",
      description:
        "Team records by year with home/away/conference splits and expected wins, filterable by year, team and conference, from GET /records.",
      operationId: "getTeamRecords",
      path: "/records",
      schema: z.object({ year: optYear, team, conference }).strict(),
      invoke: (p) =>
        client.getTeamRecords({ year: p.year, team: p.team, conference: p.conference }),
    }),
    get({
      name: "get_recruiting_groups",
      description:
        "Aggregated recruiting statistics by team and position grouping, filterable by start/end year, team and conference, from GET /recruiting/groups.",
      operationId: "getRecruitingGroups",
      path: "/recruiting/groups",
      schema: z
        .object({
          startYear: z.number().int().min(2000).optional().describe("Starting year"),
          endYear: z.number().int().min(2000).optional().describe("Ending year"),
          team,
          conference,
        })
        .strict(),
      invoke: (p) =>
        client.getRecruitingGroups({
          startYear: p.startYear,
          endYear: p.endYear,
          team: p.team,
          conference: p.conference,
        }),
    }),
    get({
      name: "get_recruiting_players",
      description:
        "Player recruiting ratings and rankings, filterable by class year, recruit classification, position, state and committed team, from GET /recruiting/players.",
      operationId: "getRecruitingPlayers",
      path: "/recruiting/players",
      schema: z
        .object({
          year: z.number().int().min(2000).optional().describe("Recruiting class year"),
          classification: z
            .string()
            .optional()
            .describe("Type of recruit (HighSchool, JUCO, PrepSchool)"),
          position: z.string().optional().describe("Position abbreviation filter"),
          state: z.string().optional().describe("State or province abbreviation filter"),
          team,
        })
        .strict(),
      invoke: (p) =>
        client.getRecruitingPlayers({
          year: p.year,
          classification: p.classification,
          position: p.position,
          state: p.state,
          team: p.team,
        }),
    }),
    get({
      name: "get_recruiting_teams",
      description:
        "Team recruiting rankings and ratings for a class year, filterable by team, from GET /recruiting/teams.",
      operationId: "getRecruitingTeams",
      path: "/recruiting/teams",
      schema: z
        .object({
          year: z.number().int().min(2000).optional().describe("Recruiting class year"),
          team,
        })
        .strict(),
      invoke: (p) => client.getRecruitingTeams({ year: p.year, team: p.team }),
    }),
    get({
      name: "get_roster",
      description: "Team roster data with player identity, position and measurables from GET /roster.",
      operationId: "getRoster",
      path: "/roster",
      schema: z
        .object({
          team: z.string().optional().describe("Team name"),
          year: z.number().int().min(2009).optional().describe("Season year"),
        })
        .strict(),
      invoke: (p) => client.getRoster({ team: p.team, year: p.year }),
    }),
    get({
      name: "get_scoreboard",
      description:
        "Live game results with score, clock, possession, betting lines and weather, filterable by classification and conference, from GET /scoreboard.",
      operationId: "getScoreboard",
      path: "/scoreboard",
      schema: z.object({ classification, conference }).strict(),
      invoke: (p) =>
        client.getScoreboard({ classification: p.classification, conference: p.conference }),
    }),
    get({
      name: "get_stat_categories",
      description: "List the team stat categories from GET /stats/categories.",
      operationId: "getStatCategories",
      path: "/stats/categories",
      schema: z.object({}).strict(),
      invoke: () => client.getStatCategories(),
    }),
    get({
      name: "get_advanced_team_game_stats",
      description:
        "Advanced team metrics by game, filterable by year, week, team, opponent and garbage time, from GET /stats/game/advanced.",
      operationId: "getAdvancedTeamGameStats",
      path: "/stats/game/advanced",
      schema: z
        .object({
          year: z.number().int().min(2001).optional().describe("Year filter"),
          week,
          team,
          opponent: z.string().optional().describe("Opponent filter"),
          excludeGarbageTime,
          seasonType,
        })
        .strict(),
      invoke: (p) =>
        client.getAdvancedTeamGameStats({
          year: p.year,
          week: p.week,
          team: p.team,
          opponent: p.opponent,
          excludeGarbageTime: p.excludeGarbageTime,
          seasonType: p.seasonType,
        }),
    }),
    get({
      name: "get_player_season_stats",
      description:
        "Player statistics by season, filterable by team, conference, week range, season type and stat category, from GET /stats/player/season.",
      operationId: "getPlayerSeasonStats",
      path: "/stats/player/season",
      schema: z
        .object({
          year,
          team,
          conference,
          startWeek: z.number().int().optional().describe("Start week filter"),
          endWeek: z.number().int().optional().describe("End week filter"),
          seasonType,
          category: z.string().optional().describe("Stat category filter (e.g. passing)"),
        })
        .strict(),
      invoke: (p) =>
        client.getPlayerSeasonStats({
          year: p.year,
          team: p.team,
          conference: p.conference,
          startWeek: p.startWeek,
          endWeek: p.endWeek,
          seasonType: p.seasonType,
          category: p.category,
        }),
    }),
    get({
      name: "get_team_season_stats",
      description:
        "Team statistics by season, filterable by year, team, conference and week range, from GET /stats/season.",
      operationId: "getTeamSeasonStats",
      path: "/stats/season",
      schema: z
        .object({
          year: z.number().int().min(2001).optional().describe("Year filter"),
          team,
          conference,
          startWeek: z.number().int().min(1).max(16).optional().describe("Starting week filter"),
          endWeek: z.number().int().min(1).max(16).optional().describe("Ending week filter"),
        })
        .strict(),
      invoke: (p) =>
        client.getTeamSeasonStats({
          year: p.year,
          team: p.team,
          conference: p.conference,
          startWeek: p.startWeek,
          endWeek: p.endWeek,
        }),
    }),
    get({
      name: "get_advanced_team_season_stats",
      description:
        "Advanced team metrics by season, filterable by year, team, garbage time and week range, from GET /stats/season/advanced.",
      operationId: "getAdvancedTeamSeasonStats",
      path: "/stats/season/advanced",
      schema: z
        .object({
          year: z.number().int().min(2001).optional().describe("Year filter"),
          team,
          excludeGarbageTime,
          startWeek: z.number().int().min(1).max(16).optional().describe("Starting week filter"),
          endWeek: z.number().int().min(1).max(16).optional().describe("Ending week filter"),
        })
        .strict(),
      invoke: (p) =>
        client.getAdvancedTeamSeasonStats({
          year: p.year,
          team: p.team,
          excludeGarbageTime: p.excludeGarbageTime,
          startWeek: p.startWeek,
          endWeek: p.endWeek,
        }),
    }),
    get({
      name: "get_talent",
      description: "Team talent composite rankings for a season from GET /talent.",
      operationId: "getTalent",
      path: "/talent",
      schema: z.object({ year: z.number().int().min(2015).optional().describe("Year filter") }).strict(),
      invoke: (p) => client.getTalent({ year: p.year }),
    }),
    get({
      name: "get_teams",
      description: "Team information with conference filter from GET /teams.",
      operationId: "getTeams",
      path: "/teams",
      schema: z.object({ conference }).strict(),
      invoke: (p) => client.getTeams({ conference: p.conference }),
    }),
    get({
      name: "get_fbs_teams",
      description: "Information on major division (FBS) teams, optionally for a year, from GET /teams/fbs.",
      operationId: "getFbsTeams",
      path: "/teams/fbs",
      schema: z.object({ year: optYear }).strict(),
      invoke: (p) => client.getFbsTeams({ year: p.year }),
    }),
    get({
      name: "get_team_matchup",
      description:
        "Head-to-head matchup history between two teams with win totals, filterable by year range, from GET /teams/matchup.",
      operationId: "getTeamMatchup",
      path: "/teams/matchup",
      schema: z
        .object({
          team1: z.string().min(1).describe("First team"),
          team2: z.string().min(1).describe("Second team"),
          minYear: z.number().int().min(1869).optional().describe("Minimum year"),
          maxYear: z.number().int().min(1869).optional().describe("Maximum year"),
        })
        .strict(),
      invoke: (p) =>
        client.getTeamMatchup({
          team1: p.team1,
          team2: p.team2,
          minYear: p.minYear,
          maxYear: p.maxYear,
        }),
    }),
    get({
      name: "get_venues",
      description: "Arena and venue information with capacity, dome/grass flags and geo location from GET /venues.",
      operationId: "getVenues",
      path: "/venues",
      schema: z.object({}).strict(),
      invoke: () => client.getVenues(),
    }),
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: OrchidClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new OrchidClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OrchidClient());

export type { ClientOptions };
