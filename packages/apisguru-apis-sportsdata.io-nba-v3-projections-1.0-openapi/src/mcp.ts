import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type DateParams,
  type DatePlayerParams,
  type FormatParams,
  type SeasonParams,
  type SeasonPlayerParams,
  type SeasonTeamParams,
} from "./client";
import type {
  DfsSlate,
  Player,
  PlayerGameProjection,
  PlayerSeasonProjection,
  StartingLineups,
  TeamDepthChart,
} from "./types";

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

/** Semantic MCP server exposing every operation of the NBA v3 Projections API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-sportsdata.io-nba-v3-projections-1.0-openapi";
const SERVER_VERSION = "1.0.0";

const formatSchema = z
  .enum(["XML", "JSON"])
  .default("JSON")
  .describe("Desired response format. Valid entries are XML or JSON.");

const baseShape = { format: formatSchema };

const emptySchema = z.object(baseShape).strict();

const dateSchema = z
  .object({
    ...baseShape,
    date: z
      .string()
      .min(1)
      .describe("The date of the game(s), e.g. 2017-DEC-01 or 2018-FEB-15."),
  })
  .strict();

const datePlayerSchema = z
  .object({
    ...baseShape,
    date: z.string().min(1).describe("The date of the game(s), e.g. 2015-JUL-31."),
    playerid: z.string().min(1).describe("Unique FantasyData Player ID, e.g. 20000571."),
  })
  .strict();

const seasonSchema = z
  .object({
    ...baseShape,
    season: z
      .string()
      .min(1)
      .describe("Year of the season with optional season type, e.g. 2018 or 2019."),
  })
  .strict();

const seasonPlayerSchema = z
  .object({
    ...baseShape,
    season: z.string().min(1).describe("Year of the season with optional season type, e.g. 2018."),
    playerid: z.string().min(1).describe("Unique FantasyData Player ID, e.g. 20000571."),
  })
  .strict();

const seasonTeamSchema = z
  .object({
    ...baseShape,
    season: z.string().min(1).describe("Year of the season with optional season type, e.g. 2018."),
    team: z.string().min(1).describe("Team abbreviation, e.g. MIA or PHI."),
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
  let parsed: z.infer<Schema>;
  try {
    parsed = schema.parse(input ?? {});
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
      name: "depth_charts",
      description: "Depth chart for each NBA team from GET /{format}/DepthCharts.",
      method: "GET",
      path: "/{format}/DepthCharts",
      operationId: "DepthCharts",
      inputSchema: emptySchema,
      handler: (input) =>
        run(emptySchema, input, async (parsed): Promise<TeamDepthChart[]> =>
          client.depthCharts({ format: parsed.format } satisfies FormatParams)
        ),
    },
    {
      name: "dfs_slates_by_date",
      description: "Daily fantasy sports slates for a date from GET /{format}/DfsSlatesByDate/{date}.",
      method: "GET",
      path: "/{format}/DfsSlatesByDate/{date}",
      operationId: "DfsSlatesByDate",
      inputSchema: dateSchema,
      handler: (input) =>
        run(dateSchema, input, async (parsed): Promise<DfsSlate[]> =>
          client.dfsSlatesByDate({ date: parsed.date, format: parsed.format } satisfies DateParams)
        ),
    },
    {
      name: "injured_players",
      description:
        "All currently injured NBA players with injury details from GET /{format}/InjuredPlayers.",
      method: "GET",
      path: "/{format}/InjuredPlayers",
      operationId: "InjuredPlayers",
      inputSchema: emptySchema,
      handler: (input) =>
        run(emptySchema, input, async (parsed): Promise<Player[]> =>
          client.injuredPlayers({ format: parsed.format } satisfies FormatParams)
        ),
    },
    {
      name: "player_game_projection_stats_by_date",
      description:
        "Projected player game stats with injuries and DFS salaries for a date from GET /{format}/PlayerGameProjectionStatsByDate/{date}.",
      method: "GET",
      path: "/{format}/PlayerGameProjectionStatsByDate/{date}",
      operationId: "ProjectedPlayerGameStatsByDateWInjuriesDfsSalaries",
      inputSchema: dateSchema,
      handler: (input) =>
        run(dateSchema, input, async (parsed): Promise<PlayerGameProjection[]> =>
          client.playerGameProjectionStatsByDate({
            date: parsed.date,
            format: parsed.format,
          } satisfies DateParams)
        ),
    },
    {
      name: "player_game_projection_stats_by_player",
      description:
        "Projected player game stats for one player on a date from GET /{format}/PlayerGameProjectionStatsByPlayer/{date}/{playerid}.",
      method: "GET",
      path: "/{format}/PlayerGameProjectionStatsByPlayer/{date}/{playerid}",
      operationId: "ProjectedPlayerGameStatsByPlayerWInjuriesDfsSalaries",
      inputSchema: datePlayerSchema,
      handler: (input) =>
        run(datePlayerSchema, input, async (parsed): Promise<PlayerGameProjection> =>
          client.playerGameProjectionStatsByPlayer({
            date: parsed.date,
            playerid: parsed.playerid,
            format: parsed.format,
          } satisfies DatePlayerParams)
        ),
    },
    {
      name: "player_season_projection_stats",
      description:
        "Projected player season stats from GET /{format}/PlayerSeasonProjectionStats/{season}.",
      method: "GET",
      path: "/{format}/PlayerSeasonProjectionStats/{season}",
      operationId: "ProjectedPlayerSeasonStats",
      inputSchema: seasonSchema,
      handler: (input) =>
        run(seasonSchema, input, async (parsed): Promise<PlayerSeasonProjection[]> =>
          client.playerSeasonProjectionStats({
            season: parsed.season,
            format: parsed.format,
          } satisfies SeasonParams)
        ),
    },
    {
      name: "player_season_projection_stats_by_player",
      description:
        "Projected player season stats for one player from GET /{format}/PlayerSeasonProjectionStatsByPlayer/{season}/{playerid}.",
      method: "GET",
      path: "/{format}/PlayerSeasonProjectionStatsByPlayer/{season}/{playerid}",
      operationId: "ProjectedPlayerSeasonStatsByPlayer",
      inputSchema: seasonPlayerSchema,
      handler: (input) =>
        run(seasonPlayerSchema, input, async (parsed): Promise<PlayerSeasonProjection> =>
          client.playerSeasonProjectionStatsByPlayer({
            season: parsed.season,
            playerid: parsed.playerid,
            format: parsed.format,
          } satisfies SeasonPlayerParams)
        ),
    },
    {
      name: "player_season_projection_stats_by_team",
      description:
        "Projected player season stats for a team from GET /{format}/PlayerSeasonProjectionStatsByTeam/{season}/{team}.",
      method: "GET",
      path: "/{format}/PlayerSeasonProjectionStatsByTeam/{season}/{team}",
      operationId: "ProjectedPlayerSeasonStatsByTeam",
      inputSchema: seasonTeamSchema,
      handler: (input) =>
        run(seasonTeamSchema, input, async (parsed): Promise<PlayerSeasonProjection[]> =>
          client.playerSeasonProjectionStatsByTeam({
            season: parsed.season,
            team: parsed.team,
            format: parsed.format,
          } satisfies SeasonTeamParams)
        ),
    },
    {
      name: "starting_lineups_by_date",
      description:
        "Projected and confirmed starting lineups for a date from GET /{format}/StartingLineupsByDate/{date}.",
      method: "GET",
      path: "/{format}/StartingLineupsByDate/{date}",
      operationId: "StartingLineupsByDate",
      inputSchema: dateSchema,
      handler: (input) =>
        run(dateSchema, input, async (parsed): Promise<StartingLineups[]> =>
          client.startingLineupsByDate({
            date: parsed.date,
            format: parsed.format,
          } satisfies DateParams)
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
