import { z } from "zod";
import {
  ApiError,
  SDK_ENDPOINTS,
  OrchidClient,
  type ClientOptions,
  type Format,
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

/** Semantic MCP server exposing every operation of the NHL v3 Scores API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-sportsdata.io-nhl-v3-scores-1.0-openapi";
const SERVER_VERSION = "0.0.1";

const formatSchema = z
  .enum(["JSON", "XML"])
  .optional()
  .describe("Desired response format; defaults to the client format (JSON).");

const emptySchema = z.object({ format: formatSchema }).strict();

const seasonSchema = z
  .object({
    format: formatSchema,
    season: z
      .string()
      .min(4)
      .describe("Season year with optional season type, e.g. 2018, 2018PRE, 2018POST, 2018STAR."),
  })
  .strict();

const dateSchema = z
  .object({
    format: formatSchema,
    date: z.string().min(4).describe("Game or news date, e.g. 2018-JAN-31."),
  })
  .strict();

const playerIdSchema = z
  .object({
    format: formatSchema,
    playerid: z.string().min(1).describe("Unique FantasyData player id, e.g. 30000007."),
  })
  .strict();

const teamSchema = z
  .object({
    format: formatSchema,
    team: z.string().min(1).describe("Team abbreviation, e.g. SJ, TOR, BOS."),
  })
  .strict();

const teamSeasonGamesSchema = z
  .object({
    format: formatSchema,
    season: z.string().min(4).describe("Season to read games from, e.g. 2019POST or 2020."),
    teamid: z.string().min(1).describe("Unique team id, e.g. 8."),
    numberofgames: z.string().min(1).describe("How many games to return: all, 10, 25."),
  })
  .strict();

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
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return errorResult(new Error(parsed.error.issues.map((issue) => issue.message).join("; ")));
  }
  try {
    return textResult(await execute(parsed.data));
  } catch (error) {
    return errorResult(error);
  }
}

type AnySchema = z.ZodType<{ format?: Format } & Record<string, unknown>>;

function operation<Schema extends AnySchema>(
  entry: {
    name: string;
    description: string;
    operationId: string;
    schema: Schema;
  },
  execute: (client: OrchidClient, parsed: z.infer<Schema>) => Promise<unknown>
): (client: OrchidClient) => McpTool<Schema> {
  const endpoint = SDK_ENDPOINTS.find((candidate) => candidate.operationId === entry.operationId);
  if (!endpoint) {
    throw new Error(`Unknown operationId: ${entry.operationId}`);
  }
  return (client: OrchidClient): McpTool<Schema> => ({
    name: entry.name,
    description: entry.description,
    method: endpoint.method,
    path: endpoint.path,
    operationId: endpoint.operationId,
    inputSchema: entry.schema,
    handler: (input: unknown) => run(entry.schema, input, (parsed) => execute(client, parsed)),
  });
}

const factories: readonly ((client: OrchidClient) => McpTool)[] = [
  operation(
    {
      name: "teams_all",
      description: "List every NHL team, active or not (GET /{format}/AllTeams).",
      operationId: "TeamsAll",
      schema: emptySchema,
    },
    (client, parsed) => client.teamsAll({ format: parsed.format })
  ),
  operation(
    {
      name: "are_games_in_progress",
      description: "Return true when at least one game is being played right now (GET /{format}/AreAnyGamesInProgress).",
      operationId: "AreGamesInProgress",
      schema: emptySchema,
    },
    (client, parsed) => client.areGamesInProgress({ format: parsed.format })
  ),
  operation(
    {
      name: "current_season",
      description: "Describe the season currently being played (GET /{format}/CurrentSeason).",
      operationId: "CurrentSeason",
      schema: emptySchema,
    },
    (client, parsed) => client.currentSeason({ format: parsed.format })
  ),
  operation(
    {
      name: "free_agents",
      description: "Player details for every free agent (GET /{format}/FreeAgents).",
      operationId: "PlayerDetailsByFreeAgent",
      schema: emptySchema,
    },
    (client, parsed) => client.freeAgents({ format: parsed.format })
  ),
  operation(
    {
      name: "schedules",
      description: "Full game schedule for a season (GET /{format}/Games/{season}).",
      operationId: "Schedules",
      schema: seasonSchema,
    },
    (client, parsed) => client.schedules({ format: parsed.format, season: parsed.season })
  ),
  operation(
    {
      name: "games_by_date",
      description: "Games played on a given date (GET /{format}/GamesByDate/{date}).",
      operationId: "GamesByDate",
      schema: dateSchema,
    },
    (client, parsed) => client.gamesByDate({ format: parsed.format, date: parsed.date })
  ),
  operation(
    {
      name: "news",
      description: "Latest NHL news items (GET /{format}/News).",
      operationId: "News",
      schema: emptySchema,
    },
    (client, parsed) => client.news({ format: parsed.format })
  ),
  operation(
    {
      name: "news_by_date",
      description: "News items published on a given date (GET /{format}/NewsByDate/{date}).",
      operationId: "NewsByDate",
      schema: dateSchema,
    },
    (client, parsed) => client.newsByDate({ format: parsed.format, date: parsed.date })
  ),
  operation(
    {
      name: "news_by_player",
      description: "News items mentioning one player (GET /{format}/NewsByPlayerID/{playerid}).",
      operationId: "NewsByPlayer",
      schema: playerIdSchema,
    },
    (client, parsed) => client.newsByPlayer({ format: parsed.format, playerid: parsed.playerid })
  ),
  operation(
    {
      name: "player_details",
      description: "Full details of one player by id (GET /{format}/Player/{playerid}).",
      operationId: "PlayerDetailsByPlayer",
      schema: playerIdSchema,
    },
    (client, parsed) => client.playerDetails({ format: parsed.format, playerid: parsed.playerid })
  ),
  operation(
    {
      name: "active_players",
      description: "All active players (GET /{format}/Players).",
      operationId: "PlayerDetailsByActive",
      schema: emptySchema,
    },
    (client, parsed) => client.activePlayers({ format: parsed.format })
  ),
  operation(
    {
      name: "players_by_team",
      description: "Every player of one team (GET /{format}/Players/{team}).",
      operationId: "PlayersByTeam",
      schema: teamSchema,
    },
    (client, parsed) => client.playersByTeam({ format: parsed.format, team: parsed.team })
  ),
  operation(
    {
      name: "players_by_team_basic",
      description: "Trimmed player rows for one team (GET /{format}/PlayersBasic/{team}).",
      operationId: "PlayersByTeamBasic",
      schema: teamSchema,
    },
    (client, parsed) => client.playersByTeamBasic({ format: parsed.format, team: parsed.team })
  ),
  operation(
    {
      name: "schedules_basic",
      description: "Lightweight schedule rows for a season (GET /{format}/SchedulesBasic/{season}).",
      operationId: "SchedulesBasic",
      schema: seasonSchema,
    },
    (client, parsed) => client.schedulesBasic({ format: parsed.format, season: parsed.season })
  ),
  operation(
    {
      name: "scores_basic",
      description: "Lightweight score rows for a date (GET /{format}/ScoresBasic/{date}).",
      operationId: "GamesByDateBasic",
      schema: dateSchema,
    },
    (client, parsed) => client.scoresBasic({ format: parsed.format, date: parsed.date })
  ),
  operation(
    {
      name: "stadiums",
      description: "Every NHL stadium with capacity and geo coordinates (GET /{format}/Stadiums).",
      operationId: "Stadiums",
      schema: emptySchema,
    },
    (client, parsed) => client.stadiums({ format: parsed.format })
  ),
  operation(
    {
      name: "standings",
      description: "Conference and division standings for a season (GET /{format}/Standings/{season}).",
      operationId: "Standings",
      schema: seasonSchema,
    },
    (client, parsed) => client.standings({ format: parsed.format, season: parsed.season })
  ),
  operation(
    {
      name: "team_game_stats_by_date",
      description: "Per-team box scores for games on a date (GET /{format}/TeamGameStatsByDate/{date}).",
      operationId: "TeamGameStatsByDate",
      schema: dateSchema,
    },
    (client, parsed) => client.teamGameStatsByDate({ format: parsed.format, date: parsed.date })
  ),
  operation(
    {
      name: "team_game_logs_by_season",
      description:
        "Game log for one team in a season, limited to a number of games (GET /{format}/TeamGameStatsBySeason/{season}/{teamid}/{numberofgames}).",
      operationId: "TeamGameLogsBySeason",
      schema: teamSeasonGamesSchema,
    },
    (client, parsed) =>
      client.teamGameLogsBySeason({
        format: parsed.format,
        season: parsed.season,
        teamid: parsed.teamid,
        numberofgames: parsed.numberofgames,
      })
  ),
  operation(
    {
      name: "team_season_stats",
      description: "Aggregated team statistics for a season (GET /{format}/TeamSeasonStats/{season}).",
      operationId: "TeamSeasonStats",
      schema: seasonSchema,
    },
    (client, parsed) => client.teamSeasonStats({ format: parsed.format, season: parsed.season })
  ),
  operation(
    {
      name: "teams_active",
      description: "Active NHL teams only (GET /{format}/teams).",
      operationId: "TeamsActive",
      schema: emptySchema,
    },
    (client, parsed) => client.activeTeams({ format: parsed.format })
  ),
];

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return factories.map((factory) => factory(client));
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
