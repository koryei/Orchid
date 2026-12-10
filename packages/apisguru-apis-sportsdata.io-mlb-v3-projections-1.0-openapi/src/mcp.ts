import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type DfsSlate,
  type DfsSlateGame,
  type DfsSlatePlayer,
  type Format,
  type Lineup,
  type Player,
  type PlayerGameProjection,
  type PlayerSeasonProjection,
  type StartingLineups,
  type TeamDepthChart,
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

/** Semantic MCP server exposing every operation of the MLB v3 Projections API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-sportsdata.io-mlb-v3-projections-1.0-openapi";
const SERVER_VERSION = "1.0.0";

const formatSchema = z
  .enum(["JSON", "XML"])
  .default("JSON")
  .describe("Desired response format: JSON or XML");

const dateSchema = z
  .string()
  .min(1)
  .describe("Date of the games or slates, e.g. 2017-JUL-31 or 2017-SEP-01");

const playerIdSchema = z
  .union([z.string().min(1), z.number().int().nonnegative()])
  .describe("Unique FantasyData player ID, e.g. 10000507");

const seasonSchema = z
  .union([z.string().min(1), z.number().int().nonnegative()])
  .describe("Season year, e.g. 2017 or 2018");

const depthChartsInputSchema = z.object({ format: formatSchema }).strict();

const dfsSlatesInputSchema = z.object({ format: formatSchema, date: dateSchema }).strict();

const injuredPlayersInputSchema = z.object({ format: formatSchema }).strict();

const gameStatsByDateInputSchema = z.object({ format: formatSchema, date: dateSchema }).strict();

const gameStatsByPlayerInputSchema = z
  .object({ format: formatSchema, date: dateSchema, playerid: playerIdSchema })
  .strict();

const seasonStatsInputSchema = z.object({ format: formatSchema, season: seasonSchema }).strict();

const startingLineupsInputSchema = z.object({ format: formatSchema, date: dateSchema }).strict();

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

function toFormat(value: "JSON" | "XML"): Format {
  return value;
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "mlb_depth_charts",
      description:
        "Return the depth chart of every active MLB team, with each player's position and depth order (GET /{format}/DepthCharts).",
      method: "GET",
      path: "/{format}/DepthCharts",
      operationId: "DepthCharts",
      inputSchema: depthChartsInputSchema,
      handler: (input) =>
        run(depthChartsInputSchema, input, async (parsed): Promise<TeamDepthChart[]> =>
          client.depthCharts(toFormat(parsed.format))
        ),
    },
    {
      name: "mlb_dfs_slates_by_date",
      description:
        "List the daily-fantasy slates (games, players, salaries and roster slots) offered on a given date (GET /{format}/DfsSlatesByDate/{date}).",
      method: "GET",
      path: "/{format}/DfsSlatesByDate/{date}",
      operationId: "DfsSlatesByDate",
      inputSchema: dfsSlatesInputSchema,
      handler: (input) =>
        run(dfsSlatesInputSchema, input, async (parsed): Promise<DfsSlate[]> =>
          client.dfsSlatesByDate(parsed.date, toFormat(parsed.format))
        ),
    },
    {
      name: "mlb_injured_players",
      description:
        "List every currently injured MLB player together with injury status, body part and notes (GET /{format}/InjuredPlayers).",
      method: "GET",
      path: "/{format}/InjuredPlayers",
      operationId: "InjuredPlayers",
      inputSchema: injuredPlayersInputSchema,
      handler: (input) =>
        run(injuredPlayersInputSchema, input, async (parsed): Promise<Player[]> =>
          client.injuredPlayers(toFormat(parsed.format))
        ),
    },
    {
      name: "mlb_projected_player_game_stats_by_date",
      description:
        "Projected player game statistics for a date, including injuries and DFS salaries for every scoring platform (GET /{format}/PlayerGameProjectionStatsByDate/{date}).",
      method: "GET",
      path: "/{format}/PlayerGameProjectionStatsByDate/{date}",
      operationId: "ProjectedPlayerGameStatsByDateWInjuriesDfsSalaries",
      inputSchema: gameStatsByDateInputSchema,
      handler: (input) =>
        run(gameStatsByDateInputSchema, input, async (parsed): Promise<PlayerGameProjection[]> =>
          client.projectedPlayerGameStatsByDate(parsed.date, toFormat(parsed.format))
        ),
    },
    {
      name: "mlb_projected_player_game_stats_by_player",
      description:
        "Projected game statistics for one player on a date, including injuries and DFS salaries (GET /{format}/PlayerGameProjectionStatsByPlayer/{date}/{playerid}).",
      method: "GET",
      path: "/{format}/PlayerGameProjectionStatsByPlayer/{date}/{playerid}",
      operationId: "ProjectedPlayerGameStatsByPlayerWInjuriesDfsSalaries",
      inputSchema: gameStatsByPlayerInputSchema,
      handler: (input) =>
        run(gameStatsByPlayerInputSchema, input, async (parsed): Promise<PlayerGameProjection[]> =>
          client.projectedPlayerGameStatsByPlayer(
            parsed.date,
            parsed.playerid,
            toFormat(parsed.format)
          )
        ),
    },
    {
      name: "mlb_projected_player_season_stats",
      description:
        "Projected season statistics for every player, including average draft position (GET /{format}/PlayerSeasonProjectionStats/{season}).",
      method: "GET",
      path: "/{format}/PlayerSeasonProjectionStats/{season}",
      operationId: "ProjectedPlayerSeasonStatsWithAdp",
      inputSchema: seasonStatsInputSchema,
      handler: (input) =>
        run(seasonStatsInputSchema, input, async (parsed): Promise<PlayerSeasonProjection[]> =>
          client.projectedPlayerSeasonStats(parsed.season, toFormat(parsed.format))
        ),
    },
    {
      name: "mlb_starting_lineups_by_date",
      description:
        "Starting batting lineups and starting pitchers for every game on a date (GET /{format}/StartingLineupsByDate/{date}).",
      method: "GET",
      path: "/{format}/StartingLineupsByDate/{date}",
      operationId: "StartingLineupsByDate",
      inputSchema: startingLineupsInputSchema,
      handler: (input) =>
        run(startingLineupsInputSchema, input, async (parsed): Promise<StartingLineups[]> =>
          client.startingLineupsByDate(parsed.date, toFormat(parsed.format))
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

export type {
  DfsSlate,
  DfsSlateGame,
  DfsSlatePlayer,
  Format,
  Lineup,
  Player,
  PlayerGameProjection,
  PlayerSeasonProjection,
  StartingLineups,
  TeamDepthChart,
};
