import { z } from "zod";
import { ApiError, OrchidClient, redactSecrets } from "./client";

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

/** Semantic MCP server exposing every operation of the CBB v3 Stats API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-sportsdata.io-cbb-v3-stats-1.0-openapi";
const SERVER_VERSION = "1.0.0";

/** Maximum nesting depth accepted for any tool input (DoS bound). */
export const MAX_INPUT_DEPTH = 8;
/** Maximum number of keys/elements accepted at any input level (DoS bound). */
export const MAX_INPUT_WIDTH = 32;
/** Maximum length of any string accepted by a tool schema (DoS bound). */
export const MAX_INPUT_STRING = 512;
/** Maximum length of a path/query segment forwarded to the API. */
export const MAX_SEGMENT_LENGTH = 256;

/** Keys that would pollute `Object.prototype` if merged into an object. */
const FORBIDDEN_KEYS = new Set(["__proto__", "prototype", "constructor"]);

/**
 * Bounded, traversal-free segment accepted by every path parameter schema:
 * starts alphanumeric, only `A-Z a-z 0-9 . _ : -`, never `..`, never `%`, no
 * slashes or control characters (linear-time regex, no ReDoS).
 */
const SAFE_SEGMENT = /^(?!.*\.\.)[A-Za-z0-9][A-Za-z0-9._:-]*$/;

/**
 * Reject oversized, deeply nested or prototype-polluting tool input before it
 * reaches Zod, so hostile payloads cannot exhaust the stack or the heap.
 */
export function assertBoundedInput(value: unknown, depth = 0): void {
  if (depth > MAX_INPUT_DEPTH) {
    throw new Error("MCP input exceeds the maximum nesting depth");
  }
  if (typeof value === "string") {
    if (value.length > MAX_INPUT_STRING) {
      throw new Error("MCP input string exceeds the maximum length");
    }
    return;
  }
  if (Array.isArray(value)) {
    if (value.length > MAX_INPUT_WIDTH) {
      throw new Error("MCP input array exceeds the maximum width");
    }
    for (const item of value) {
      assertBoundedInput(item, depth + 1);
    }
    return;
  }
  if (value !== null && typeof value === "object") {
    const record = value as Record<string, unknown>;
    const keys = Object.keys(record);
    if (keys.length > MAX_INPUT_WIDTH) {
      throw new Error("MCP input object exceeds the maximum width");
    }
    for (const key of keys) {
      if (FORBIDDEN_KEYS.has(key)) {
        throw new Error("Prototype pollution key rejected");
      }
      assertBoundedInput(record[key], depth + 1);
    }
  }
}

const formatField = z
  .enum(["JSON", "XML"])
  .optional()
  .describe("Desired response format; defaults to the client format (JSON).");

const requiredString = (description: string): z.ZodString =>
  z
    .string()
    .min(1)
    .max(MAX_SEGMENT_LENGTH)
    .regex(SAFE_SEGMENT, "Segment contains an unsafe character or traversal sequence")
    .describe(description);

const idField = (description: string): z.ZodString => requiredString(description);

const seasonField = requiredString(
  "Year of the season with optional season type, e.g. 2018, 2018PRE, 2018POST, 2019."
);

const dateField = requiredString("Date of the game(s), e.g. 2018-FEB-27 or 2017-DEC-01.");

const playerIdField = requiredString("Unique FantasyData player ID, e.g. 60003802.");

const teamField = requiredString("Team abbreviation, e.g. SF or NYY.");

const numberOfGamesField = requiredString("How many games to return: all, 10, 25.");

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data);
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  const safe = redactSecrets(message);
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${safe}` : safe }],
    isError: true,
  };
}

type ToolMeta = {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
};

/**
 * Build the MCP tool catalogue bound to a specific SDK client: one tool per
 * OpenAPI operation, each with a strict Zod input schema and a live handler.
 */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  function make<S extends z.ZodObject<z.ZodRawShape>>(
    meta: ToolMeta,
    inputSchema: S,
    call: (input: z.infer<S>) => Promise<unknown>
  ): McpTool<S> {
    return {
      ...meta,
      inputSchema,
      handler: async (input: unknown): Promise<McpToolResult> => {
        try {
          assertBoundedInput(input);
        } catch (error) {
          return errorResult(error);
        }
        const parsed = inputSchema.safeParse(input);
        if (!parsed.success) {
          return errorResult(new Error(parsed.error.message));
        }
        try {
          return textResult(await call(parsed.data));
        } catch (error) {
          return errorResult(error);
        }
      },
    };
  }

  return [
    make(
      {
        name: "are_games_in_progress",
        description: "True when at least one CBB game is being played right now.",
        method: "GET",
        path: "/{format}/AreAnyGamesInProgress",
        operationId: "AreGamesInProgress",
      },
      z.object({ format: formatField }).strict(),
      async (input) => client.areGamesInProgress({ format: input.format })
    ),
    make(
      {
        name: "box_score",
        description: "Full box score (game, periods, player and team stats) for one game ID.",
        method: "GET",
        path: "/{format}/BoxScore/{gameid}",
        operationId: "BoxScore",
      },
      z.object({ gameid: idField("GameID of a CBB game, e.g. 14620 or 16905."), format: formatField }).strict(),
      async (input) => client.boxScore({ gameid: input.gameid, format: input.format })
    ),
    make(
      {
        name: "box_scores_by_date",
        description: "All box scores for every game played on a given date.",
        method: "GET",
        path: "/{format}/BoxScores/{date}",
        operationId: "BoxScoresByDate",
      },
      z.object({ date: dateField, format: formatField }).strict(),
      async (input) => client.boxScoresByDate({ date: input.date, format: input.format })
    ),
    make(
      {
        name: "box_scores_by_date_delta",
        description: "Box scores for a date limited to stats changed within the last N minutes.",
        method: "GET",
        path: "/{format}/BoxScoresDelta/{date}/{minutes}",
        operationId: "BoxScoresByDateDelta",
      },
      z
        .object({
          date: dateField,
          minutes: requiredString("Minutes to look back: 1 or 2."),
          format: formatField,
        })
        .strict(),
      async (input) =>
        client.boxScoresByDateDelta({ date: input.date, minutes: input.minutes, format: input.format })
    ),
    make(
      {
        name: "current_season",
        description: "The current CBB season descriptor.",
        method: "GET",
        path: "/{format}/CurrentSeason",
        operationId: "CurrentSeason",
      },
      z.object({ format: formatField }).strict(),
      async (input) => client.currentSeason({ format: input.format })
    ),
    make(
      {
        name: "schedules",
        description: "Every game of a season (regular, pre, post or tournament).",
        method: "GET",
        path: "/{format}/Games/{season}",
        operationId: "Schedules",
      },
      z.object({ season: seasonField, format: formatField }).strict(),
      async (input) => client.schedules({ season: input.season, format: input.format })
    ),
    make(
      {
        name: "games_by_date",
        description: "Games scheduled or played on a given date.",
        method: "GET",
        path: "/{format}/GamesByDate/{date}",
        operationId: "GamesByDate",
      },
      z.object({ date: dateField, format: formatField }).strict(),
      async (input) => client.gamesByDate({ date: input.date, format: input.format })
    ),
    make(
      {
        name: "injured_players",
        description: "All currently injured college basketball players with injury details.",
        method: "GET",
        path: "/{format}/InjuredPlayers",
        operationId: "InjuredPlayers",
      },
      z.object({ format: formatField }).strict(),
      async (input) => client.injuredPlayers({ format: input.format })
    ),
    make(
      {
        name: "league_hierarchy",
        description: "Conferences and their teams for the CBB league.",
        method: "GET",
        path: "/{format}/LeagueHierarchy",
        operationId: "LeagueHierarchy",
      },
      z.object({ format: formatField }).strict(),
      async (input) => client.leagueHierarchy({ format: input.format })
    ),
    make(
      {
        name: "player_details_by_player",
        description: "Player profile for a single FantasyData player ID.",
        method: "GET",
        path: "/{format}/Player/{playerid}",
        operationId: "PlayerDetailsByPlayer",
      },
      z.object({ playerid: playerIdField, format: formatField }).strict(),
      async (input) => client.playerDetailsByPlayer({ playerid: input.playerid, format: input.format })
    ),
    make(
      {
        name: "projected_player_game_stats_by_date",
        description: "Projected player game stats for every player active on a date.",
        method: "GET",
        path: "/{format}/PlayerGameProjectionStatsByDate/{date}",
        operationId: "ProjectedPlayerGameStatsByDate",
      },
      z.object({ date: dateField, format: formatField }).strict(),
      async (input) => client.projectedPlayerGameStatsByDate({ date: input.date, format: input.format })
    ),
    make(
      {
        name: "projected_player_game_stats_by_player",
        description: "Projected player game stats for one player on one date.",
        method: "GET",
        path: "/{format}/PlayerGameProjectionStatsByPlayer/{date}/{playerid}",
        operationId: "ProjectedPlayerGameStatsByPlayer",
      },
      z.object({ date: dateField, playerid: playerIdField, format: formatField }).strict(),
      async (input) =>
        client.projectedPlayerGameStatsByPlayer({
          date: input.date,
          playerid: input.playerid,
          format: input.format,
        })
    ),
    make(
      {
        name: "player_game_stats_by_date",
        description: "Actual player game stats for every player active on a date.",
        method: "GET",
        path: "/{format}/PlayerGameStatsByDate/{date}",
        operationId: "PlayerGameStatsByDate",
      },
      z.object({ date: dateField, format: formatField }).strict(),
      async (input) => client.playerGameStatsByDate({ date: input.date, format: input.format })
    ),
    make(
      {
        name: "player_game_stats_by_player",
        description: "Actual player game stats for one player on one date.",
        method: "GET",
        path: "/{format}/PlayerGameStatsByPlayer/{date}/{playerid}",
        operationId: "PlayerGameStatsByPlayer",
      },
      z.object({ date: dateField, playerid: playerIdField, format: formatField }).strict(),
      async (input) =>
        client.playerGameStatsByPlayer({ date: input.date, playerid: input.playerid, format: input.format })
    ),
    make(
      {
        name: "player_game_logs_by_season",
        description: "Game-by-game log for one player across a season.",
        method: "GET",
        path: "/{format}/PlayerGameStatsBySeason/{season}/{playerid}/{numberofgames}",
        operationId: "PlayerGameLogsBySeason",
      },
      z
        .object({
          season: seasonField,
          playerid: playerIdField,
          numberofgames: numberOfGamesField,
          format: formatField,
        })
        .strict(),
      async (input) =>
        client.playerGameLogsBySeason({
          season: input.season,
          playerid: input.playerid,
          numberofgames: input.numberofgames,
          format: input.format,
        })
    ),
    make(
      {
        name: "player_season_stats",
        description: "Season totals for every player in a season.",
        method: "GET",
        path: "/{format}/PlayerSeasonStats/{season}",
        operationId: "PlayerSeasonStats",
      },
      z.object({ season: seasonField, format: formatField }).strict(),
      async (input) => client.playerSeasonStats({ season: input.season, format: input.format })
    ),
    make(
      {
        name: "player_season_stats_by_player",
        description: "Season totals for a single player.",
        method: "GET",
        path: "/{format}/PlayerSeasonStatsByPlayer/{season}/{playerid}",
        operationId: "PlayerSeasonStatsByPlayer",
      },
      z.object({ season: seasonField, playerid: playerIdField, format: formatField }).strict(),
      async (input) =>
        client.playerSeasonStatsByPlayer({
          season: input.season,
          playerid: input.playerid,
          format: input.format,
        })
    ),
    make(
      {
        name: "player_season_stats_by_team",
        description: "Season totals for every player on a team.",
        method: "GET",
        path: "/{format}/PlayerSeasonStatsByTeam/{season}/{team}",
        operationId: "PlayerSeasonStatsByTeam",
      },
      z.object({ season: seasonField, team: teamField, format: formatField }).strict(),
      async (input) =>
        client.playerSeasonStatsByTeam({ season: input.season, team: input.team, format: input.format })
    ),
    make(
      {
        name: "player_details_by_active",
        description: "Every active CBB player.",
        method: "GET",
        path: "/{format}/Players",
        operationId: "PlayerDetailsByActive",
      },
      z.object({ format: formatField }).strict(),
      async (input) => client.playerDetailsByActive({ format: input.format })
    ),
    make(
      {
        name: "player_details_by_team",
        description: "Every player on a team.",
        method: "GET",
        path: "/{format}/Players/{team}",
        operationId: "PlayerDetailsByTeam",
      },
      z.object({ team: teamField, format: formatField }).strict(),
      async (input) => client.playerDetailsByTeam({ team: input.team, format: input.format })
    ),
    make(
      {
        name: "stadiums",
        description: "All CBB stadiums with location and capacity.",
        method: "GET",
        path: "/{format}/Stadiums",
        operationId: "Stadiums",
      },
      z.object({ format: formatField }).strict(),
      async (input) => client.stadiums({ format: input.format })
    ),
    make(
      {
        name: "team_game_stats_by_date",
        description: "Team game stats for every game played on a date.",
        method: "GET",
        path: "/{format}/TeamGameStatsByDate/{date}",
        operationId: "TeamGameStatsByDate",
      },
      z.object({ date: dateField, format: formatField }).strict(),
      async (input) => client.teamGameStatsByDate({ date: input.date, format: input.format })
    ),
    make(
      {
        name: "team_game_logs_by_season",
        description: "Game-by-game log of total team statistics for a season.",
        method: "GET",
        path: "/{format}/TeamGameStatsBySeason/{season}/{teamid}/{numberofgames}",
        operationId: "TeamGameLogsBySeason",
      },
      z
        .object({
          season: seasonField,
          teamid: idField("Unique team ID, e.g. 1."),
          numberofgames: numberOfGamesField,
          format: formatField,
        })
        .strict(),
      async (input) =>
        client.teamGameLogsBySeason({
          season: input.season,
          teamid: input.teamid,
          numberofgames: input.numberofgames,
          format: input.format,
        })
    ),
    make(
      {
        name: "team_season_stats",
        description: "Season totals for every team in a season.",
        method: "GET",
        path: "/{format}/TeamSeasonStats/{season}",
        operationId: "TeamSeasonStats",
      },
      z.object({ season: seasonField, format: formatField }).strict(),
      async (input) => client.teamSeasonStats({ season: input.season, format: input.format })
    ),
    make(
      {
        name: "tournament_hierarchy",
        description: "Tournament bracket structure, seeds and games for a season.",
        method: "GET",
        path: "/{format}/Tournament/{season}",
        operationId: "TournamentHierarchy",
      },
      z.object({ season: seasonField, format: formatField }).strict(),
      async (input) => client.tournamentHierarchy({ season: input.season, format: input.format })
    ),
    make(
      {
        name: "teams",
        description: "All CBB teams with conference, record and stadium.",
        method: "GET",
        path: "/{format}/teams",
        operationId: "Teams",
      },
      z.object({ format: formatField }).strict(),
      async (input) => client.teams({ format: input.format })
    ),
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
      if (FORBIDDEN_KEYS.has(name) || !/^[A-Za-z0-9_-]{1,64}$/.test(name)) {
        return { content: [{ type: "text", text: "Invalid tool name" }], isError: true };
      }
      const tool = tools.find((entry) => entry.name === name);
      if (!tool) {
        return { content: [{ type: "text", text: `Unknown tool: ${redactSecrets(name)}` }], isError: true };
      }
      return tool.handler(input);
    },
  };
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new OrchidClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OrchidClient());
