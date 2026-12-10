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

/** Semantic MCP server exposing every operation of the SportsDataIO Golf v2 API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-sportsdata.io-golf-v2-1.0-openapi";
const SERVER_VERSION = "1.0";

const formatSchema = z
  .enum(["JSON", "XML"])
  .default("JSON")
  .describe("Desired response format: JSON or XML");

const tournamentIdSchema = z
  .union([z.string().min(1), z.number().int()])
  .describe("Tournament identifier, e.g. 58 or 61 (see the tournaments tool)");

const playerIdSchema = z
  .union([z.string().min(1), z.number().int()])
  .describe("Unique FantasyData player identifier, e.g. 40000019");

const seasonSchema = z
  .union([z.string().min(1), z.number().int()])
  .describe("Season year, e.g. 2016 or 2017");

const dateSchema = z
  .string()
  .min(1)
  .describe("Date of the news items, e.g. 2015-JUL-31");

const emptySchema = z.object({}).strict();

const formatOnlySchema = z.object({ format: formatSchema }).strict();

const tournamentSchema = z
  .object({ format: formatSchema, tournamentId: tournamentIdSchema })
  .strict();

const playerSchema = z.object({ format: formatSchema, playerId: playerIdSchema }).strict();

const seasonOnlySchema = z.object({ format: formatSchema, season: seasonSchema }).strict();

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
      name: "current_season",
      description: "Get the current golf season from GET /{format}/CurrentSeason.",
      method: "GET",
      path: "/{format}/CurrentSeason",
      operationId: "CurrentSeason",
      inputSchema: formatOnlySchema,
      handler: (input) =>
        run(formatOnlySchema, input, (parsed) => client.currentSeason(parsed.format)),
    },
    {
      name: "dfs_slates",
      description:
        "List DFS slates (players, salaries, tournaments) for a tournament from GET /{format}/DfsSlatesByTournament/{tournamentid}.",
      method: "GET",
      path: "/{format}/DfsSlatesByTournament/{tournamentid}",
      operationId: "DfsSlates",
      inputSchema: tournamentSchema,
      handler: (input) =>
        run(tournamentSchema, input, (parsed) =>
          client.dfsSlatesByTournament(parsed.format, parsed.tournamentId)
        ),
    },
    {
      name: "injuries",
      description: "List current player injuries from GET /{format}/Injuries.",
      method: "GET",
      path: "/{format}/Injuries",
      operationId: "Injuries",
      inputSchema: formatOnlySchema,
      handler: (input) => run(formatOnlySchema, input, (parsed) => client.injuries(parsed.format)),
    },
    {
      name: "injuries_historical",
      description: "List historical player injuries from GET /{format}/InjuriesByHistorical.",
      method: "GET",
      path: "/{format}/InjuriesByHistorical",
      operationId: "InjuriesHistorical",
      inputSchema: formatOnlySchema,
      handler: (input) =>
        run(formatOnlySchema, input, (parsed) => client.injuriesHistorical(parsed.format)),
    },
    {
      name: "leaderboard",
      description:
        "Get the tournament leaderboard with per-player rounds and holes from GET /{format}/Leaderboard/{tournamentid}.",
      method: "GET",
      path: "/{format}/Leaderboard/{tournamentid}",
      operationId: "Leaderboard",
      inputSchema: tournamentSchema,
      handler: (input) =>
        run(tournamentSchema, input, (parsed) =>
          client.leaderboard(parsed.format, parsed.tournamentId)
        ),
    },
    {
      name: "news",
      description: "List the latest golf news articles from GET /{format}/News.",
      method: "GET",
      path: "/{format}/News",
      operationId: "News",
      inputSchema: formatOnlySchema,
      handler: (input) => run(formatOnlySchema, input, (parsed) => client.news(parsed.format)),
    },
    {
      name: "news_by_date",
      description: "List news articles for a specific date from GET /{format}/NewsByDate/{date}.",
      method: "GET",
      path: "/{format}/NewsByDate/{date}",
      operationId: "NewsByDate",
      inputSchema: z.object({ format: formatSchema, date: dateSchema }).strict(),
      handler: (input) =>
        run(
          z.object({ format: formatSchema, date: dateSchema }).strict(),
          input,
          (parsed) => client.newsByDate(parsed.format, parsed.date)
        ),
    },
    {
      name: "news_by_player",
      description: "List news articles about one player from GET /{format}/NewsByPlayerID/{playerid}.",
      method: "GET",
      path: "/{format}/NewsByPlayerID/{playerid}",
      operationId: "NewsByPlayer",
      inputSchema: playerSchema,
      handler: (input) =>
        run(playerSchema, input, (parsed) => client.newsByPlayerId(parsed.format, parsed.playerId)),
    },
    {
      name: "player",
      description: "Get a single golfer profile from GET /{format}/Player/{playerid}.",
      method: "GET",
      path: "/{format}/Player/{playerid}",
      operationId: "Player",
      inputSchema: playerSchema,
      handler: (input) =>
        run(playerSchema, input, (parsed) => client.player(parsed.format, parsed.playerId)),
    },
    {
      name: "player_season_stats",
      description:
        "Get player season stats including world golf ranking from GET /{format}/PlayerSeasonStats/{season}.",
      method: "GET",
      path: "/{format}/PlayerSeasonStats/{season}",
      operationId: "PlayerSeasonStatsWWorldGolfRankings",
      inputSchema: seasonOnlySchema,
      handler: (input) =>
        run(seasonOnlySchema, input, (parsed) =>
          client.playerSeasonStats(parsed.format, parsed.season)
        ),
    },
    {
      name: "player_tournament_projection_stats",
      description:
        "Get projected player tournament stats with DraftKings salaries from GET /{format}/PlayerTournamentProjectionStats/{tournamentid}.",
      method: "GET",
      path: "/{format}/PlayerTournamentProjectionStats/{tournamentid}",
      operationId: "PlayerTournamentProjectedStatsWDraftkingsSalaries",
      inputSchema: tournamentSchema,
      handler: (input) =>
        run(tournamentSchema, input, (parsed) =>
          client.playerTournamentProjectionStats(parsed.format, parsed.tournamentId)
        ),
    },
    {
      name: "player_tournament_stats_by_player",
      description:
        "Get one player's tournament stats from GET /{format}/PlayerTournamentStatsByPlayer/{tournamentid}/{playerid}.",
      method: "GET",
      path: "/{format}/PlayerTournamentStatsByPlayer/{tournamentid}/{playerid}",
      operationId: "PlayerTournamentStatsByPlayer",
      inputSchema: tournamentSchema
        .extend({ playerId: playerIdSchema })
        .strict(),
      handler: (input) =>
        run(
          tournamentSchema.extend({ playerId: playerIdSchema }).strict(),
          input,
          (parsed) =>
            client.playerTournamentStatsByPlayer(
              parsed.format,
              parsed.tournamentId,
              parsed.playerId
            )
        ),
    },
    {
      name: "players",
      description: "List every golfer known to the API from GET /{format}/Players.",
      method: "GET",
      path: "/{format}/Players",
      operationId: "Players",
      inputSchema: formatOnlySchema,
      handler: (input) => run(formatOnlySchema, input, (parsed) => client.players(parsed.format)),
    },
    {
      name: "tournaments",
      description: "List the tournament schedule from GET /{format}/Tournaments.",
      method: "GET",
      path: "/{format}/Tournaments",
      operationId: "Schedule",
      inputSchema: emptySchema
        .extend({ format: formatSchema })
        .strict(),
      handler: (input) =>
        run(
          emptySchema.extend({ format: formatSchema }).strict(),
          input,
          (parsed) => client.tournaments(parsed.format)
        ),
    },
    {
      name: "tournaments_by_season",
      description: "List the tournament schedule for a season from GET /{format}/Tournaments/{season}.",
      method: "GET",
      path: "/{format}/Tournaments/{season}",
      operationId: "ScheduleBySeason",
      inputSchema: seasonOnlySchema,
      handler: (input) =>
        run(seasonOnlySchema, input, (parsed) =>
          client.tournamentsBySeason(parsed.format, parsed.season)
        ),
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
