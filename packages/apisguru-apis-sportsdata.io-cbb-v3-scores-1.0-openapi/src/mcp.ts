import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type Conference,
  type Game,
  type Player,
  type PlayerBasic,
  type ResponseFormat,
  type ScheduleBasic,
  type ScoreBasic,
  type Season,
  type Stadium,
  type Team,
  type TeamBasic,
  type TeamGame,
  type TeamSeason,
  type Tournament,
} from "./client";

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

/** Semantic MCP server exposing every operation of the CBB v3 Scores API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-sportsdata.io-cbb-v3-scores-1.0-openapi";
const SERVER_VERSION = "1.0";

const formatSchema = z
  .enum(["json", "xml", "JSON", "XML"])
  .optional()
  .describe("Response format; the API accepts JSON or XML (default json)");

const seasonParam = z
  .string()
  .min(1)
  .describe("Season year with optional season type, e.g. 2020, 2019POST, 2018PRE");
const dateParam = z.string().min(1).describe("Game date, e.g. 2018-FEB-27");
const teamParam = z.string().min(1).describe("Team abbreviation, e.g. DUKE, UK");

const emptySchema = z.object({ format: formatSchema }).strict();
const seasonSchema = z.object({ season: seasonParam, format: formatSchema }).strict();
const dateSchema = z.object({ date: dateParam, format: formatSchema }).strict();
const teamSchema = z.object({ team: teamParam, format: formatSchema }).strict();
const playerSchema = z
  .object({ playerid: z.string().min(1).describe("Unique FantasyData player id, e.g. 60003802"), format: formatSchema })
  .strict();
const teamSeasonSchema = z.object({ season: seasonParam, team: teamParam, format: formatSchema }).strict();
const teamGameLogSchema = z
  .object({
    season: seasonParam,
    teamid: z.string().min(1).describe("Unique team id, e.g. 1"),
    numberofgames: z.string().min(1).describe("How many games to return: all, 10, 25"),
    format: formatSchema,
  })
  .strict();

function normalizeFormat(value: "json" | "xml" | "JSON" | "XML" | undefined): ResponseFormat | undefined {
  if (value === undefined) {
    return undefined;
  }
  return value.toUpperCase() === "XML" ? "xml" : "json";
}

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data);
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

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "are_games_in_progress",
      description: "Returns true when at least one college basketball game is being played right now.",
      method: "GET",
      path: "/{format}/AreAnyGamesInProgress",
      operationId: "AreGamesInProgress",
      inputSchema: emptySchema,
      handler: (input) =>
        run(emptySchema, input, (parsed): Promise<boolean> =>
          client.areGamesInProgress({ format: normalizeFormat(parsed.format) })
        ),
    },
    {
      name: "current_season",
      description: "Returns the season currently being played, including start and end years.",
      method: "GET",
      path: "/{format}/CurrentSeason",
      operationId: "CurrentSeason",
      inputSchema: emptySchema,
      handler: (input) =>
        run(emptySchema, input, (parsed): Promise<Season> =>
          client.currentSeason({ format: normalizeFormat(parsed.format) })
        ),
    },
    {
      name: "schedules",
      description: "Returns every game of a season, including betting lines, periods and stadium.",
      method: "GET",
      path: "/{format}/Games/{season}",
      operationId: "Schedules",
      inputSchema: seasonSchema,
      handler: (input) =>
        run(seasonSchema, input, (parsed): Promise<Game[]> =>
          client.schedules({ season: parsed.season }, { format: normalizeFormat(parsed.format) })
        ),
    },
    {
      name: "games_by_date",
      description: "Returns the games played on a specific date.",
      method: "GET",
      path: "/{format}/GamesByDate/{date}",
      operationId: "GamesByDate",
      inputSchema: dateSchema,
      handler: (input) =>
        run(dateSchema, input, (parsed): Promise<Game[]> =>
          client.gamesByDate({ date: parsed.date }, { format: normalizeFormat(parsed.format) })
        ),
    },
    {
      name: "injured_players",
      description: "Returns all currently injured players with their injury status, body part and notes.",
      method: "GET",
      path: "/{format}/InjuredPlayers",
      operationId: "InjuredPlayers",
      inputSchema: emptySchema,
      handler: (input) =>
        run(emptySchema, input, (parsed): Promise<Player[]> =>
          client.injuredPlayers({ format: normalizeFormat(parsed.format) })
        ),
    },
    {
      name: "league_hierarchy",
      description: "Returns the conference hierarchy with every team nested under its conference.",
      method: "GET",
      path: "/{format}/LeagueHierarchy",
      operationId: "LeagueHierarchy",
      inputSchema: emptySchema,
      handler: (input) =>
        run(emptySchema, input, (parsed): Promise<Conference[]> =>
          client.leagueHierarchy({ format: normalizeFormat(parsed.format) })
        ),
    },
    {
      name: "player_details_by_player",
      description: "Returns a single player profile by its unique FantasyData player id.",
      method: "GET",
      path: "/{format}/Player/{playerid}",
      operationId: "PlayerDetailsByPlayer",
      inputSchema: playerSchema,
      handler: (input) =>
        run(playerSchema, input, (parsed): Promise<Player> =>
          client.playerDetailsByPlayer({ playerid: parsed.playerid }, { format: normalizeFormat(parsed.format) })
        ),
    },
    {
      name: "player_details_by_active",
      description: "Returns every active college basketball player.",
      method: "GET",
      path: "/{format}/Players",
      operationId: "PlayerDetailsByActive",
      inputSchema: emptySchema,
      handler: (input) =>
        run(emptySchema, input, (parsed): Promise<Player[]> =>
          client.playerDetailsByActive({ format: normalizeFormat(parsed.format) })
        ),
    },
    {
      name: "player_details_by_team",
      description: "Returns the players of one team.",
      method: "GET",
      path: "/{format}/Players/{team}",
      operationId: "PlayerDetailsByTeam",
      inputSchema: teamSchema,
      handler: (input) =>
        run(teamSchema, input, (parsed): Promise<Player[]> =>
          client.playerDetailsByTeam({ team: parsed.team }, { format: normalizeFormat(parsed.format) })
        ),
    },
    {
      name: "players_by_team_basic",
      description: "Returns compact player records for one team.",
      method: "GET",
      path: "/{format}/PlayersBasic/{team}",
      operationId: "PlayersByTeamBasic",
      inputSchema: teamSchema,
      handler: (input) =>
        run(teamSchema, input, (parsed): Promise<PlayerBasic[]> =>
          client.playersByTeamBasic({ team: parsed.team }, { format: normalizeFormat(parsed.format) })
        ),
    },
    {
      name: "schedules_basic",
      description: "Returns a compact schedule for a season.",
      method: "GET",
      path: "/{format}/SchedulesBasic/{season}",
      operationId: "SchedulesBasic",
      inputSchema: seasonSchema,
      handler: (input) =>
        run(seasonSchema, input, (parsed): Promise<ScheduleBasic[]> =>
          client.schedulesBasic({ season: parsed.season }, { format: normalizeFormat(parsed.format) })
        ),
    },
    {
      name: "games_by_date_basic",
      description: "Returns compact scores for a date.",
      method: "GET",
      path: "/{format}/ScoresBasic/{date}",
      operationId: "GamesByDateBasic",
      inputSchema: dateSchema,
      handler: (input) =>
        run(dateSchema, input, (parsed): Promise<ScoreBasic[]> =>
          client.gamesByDateBasic({ date: parsed.date }, { format: normalizeFormat(parsed.format) })
        ),
    },
    {
      name: "stadiums",
      description: "Returns every stadium with address, capacity and geo coordinates.",
      method: "GET",
      path: "/{format}/Stadiums",
      operationId: "Stadiums",
      inputSchema: emptySchema,
      handler: (input) =>
        run(emptySchema, input, (parsed): Promise<Stadium[]> =>
          client.stadiums({ format: normalizeFormat(parsed.format) })
        ),
    },
    {
      name: "team_game_stats_by_date",
      description: "Returns team box scores for every game played on a date.",
      method: "GET",
      path: "/{format}/TeamGameStatsByDate/{date}",
      operationId: "TeamGameStatsByDate",
      inputSchema: dateSchema,
      handler: (input) =>
        run(dateSchema, input, (parsed): Promise<TeamGame[]> =>
          client.teamGameStatsByDate({ date: parsed.date }, { format: normalizeFormat(parsed.format) })
        ),
    },
    {
      name: "team_game_logs_by_season",
      description: "Returns a game-by-game log of total team statistics for a season.",
      method: "GET",
      path: "/{format}/TeamGameStatsBySeason/{season}/{teamid}/{numberofgames}",
      operationId: "TeamGameLogsBySeason",
      inputSchema: teamGameLogSchema,
      handler: (input) =>
        run(teamGameLogSchema, input, (parsed): Promise<TeamGame[]> =>
          client.teamGameLogsBySeason(
            { season: parsed.season, teamid: parsed.teamid, numberofgames: parsed.numberofgames },
            { format: normalizeFormat(parsed.format) }
          )
        ),
    },
    {
      name: "team_schedule",
      description: "Returns the schedule of one team for a season.",
      method: "GET",
      path: "/{format}/TeamSchedule/{season}/{team}",
      operationId: "TeamSchedule",
      inputSchema: teamSeasonSchema,
      handler: (input) =>
        run(teamSeasonSchema, input, (parsed): Promise<Game[]> =>
          client.teamSchedule({ season: parsed.season, team: parsed.team }, { format: normalizeFormat(parsed.format) })
        ),
    },
    {
      name: "team_season_stats",
      description: "Returns aggregate team statistics for a season.",
      method: "GET",
      path: "/{format}/TeamSeasonStats/{season}",
      operationId: "TeamSeasonStats",
      inputSchema: seasonSchema,
      handler: (input) =>
        run(seasonSchema, input, (parsed): Promise<TeamSeason[]> =>
          client.teamSeasonStats({ season: parsed.season }, { format: normalizeFormat(parsed.format) })
        ),
    },
    {
      name: "teams_basic",
      description: "Returns compact team records including stadium and conference.",
      method: "GET",
      path: "/{format}/TeamsBasic",
      operationId: "TeamsBasic",
      inputSchema: emptySchema,
      handler: (input) =>
        run(emptySchema, input, (parsed): Promise<TeamBasic[]> =>
          client.teamsBasic({ format: normalizeFormat(parsed.format) })
        ),
    },
    {
      name: "tournament_hierarchy",
      description: "Returns the tournament bracket, its games and bracket conferences for a season.",
      method: "GET",
      path: "/{format}/Tournament/{season}",
      operationId: "TournamentHierarchy",
      inputSchema: seasonSchema,
      handler: (input) =>
        run(seasonSchema, input, (parsed): Promise<Tournament> =>
          client.tournamentHierarchy({ season: parsed.season }, { format: normalizeFormat(parsed.format) })
        ),
    },
    {
      name: "teams",
      description: "Returns every team with standings, conference and stadium.",
      method: "GET",
      path: "/{format}/teams",
      operationId: "Teams",
      inputSchema: emptySchema,
      handler: (input) =>
        run(emptySchema, input, (parsed): Promise<Team[]> => client.teams({ format: normalizeFormat(parsed.format) })),
    },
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
      tools.map((tool) => ({ name: tool.name, description: tool.description, inputSchema: tool.inputSchema })),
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
