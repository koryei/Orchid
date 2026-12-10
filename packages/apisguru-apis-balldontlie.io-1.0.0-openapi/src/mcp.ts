import { z } from "zod";
import { ApiError, OrchidClient, type ClientOptions, type Game, type Paginated, type Player, type Stat, type Team } from "./client";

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

/** Semantic MCP server exposing every operation of the balldontlie API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-balldontlie.io-1.0.0-openapi";
const SERVER_VERSION = "0.0.1";

const idSchema = z.number().int().positive();
const pagingShape = {
  perPage: z.number().int().positive().max(100).optional().describe("Results per page (per_page)"),
  cursor: z.number().int().positive().optional().describe("Pagination cursor"),
};

const gamesSchema = z
  .object({
    seasons: z.array(z.number().int()).min(1).optional().describe("Season years, e.g. [2018]"),
    teamIds: z.array(idSchema).min(1).optional().describe("Team ids to filter by"),
    ...pagingShape,
  })
  .strict();

const gameIdSchema = z
  .object({ gameId: idSchema.describe("Game id, e.g. 32881") })
  .strict();

const playersSchema = z
  .object({
    search: z.string().min(1).optional().describe("Player name search term, e.g. lebron"),
    ...pagingShape,
  })
  .strict();

const playerIdSchema = z
  .object({ playerId: idSchema.describe("Player id, e.g. 237") })
  .strict();

const statsSchema = z
  .object({
    seasons: z.array(z.number().int()).min(1).optional().describe("Season years, e.g. [2018]"),
    playerIds: z.array(idSchema).min(1).optional().describe("Player ids to filter by"),
    ...pagingShape,
  })
  .strict();

const emptySchema = z.object({}).strict();

const teamIdSchema = z
  .object({ teamId: idSchema.describe("Team id, e.g. 1") })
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
      name: "all_games",
      description:
        "List NBA games, optionally filtered by seasons and team ids, from GET /api/v1/games.",
      method: "GET",
      path: "/api/v1/games",
      operationId: "allGamesExampleParameters",
      inputSchema: gamesSchema,
      handler: (input) =>
        run(gamesSchema, input, async (parsed): Promise<Paginated<Game>> =>
          client.allGames({ seasons: parsed.seasons, teamIds: parsed.teamIds, perPage: parsed.perPage, cursor: parsed.cursor })
        ),
    },
    {
      name: "specific_game",
      description: "Fetch a single NBA game by id from GET /api/v1/games/{id}.",
      method: "GET",
      path: "/api/v1/games/32881",
      operationId: "specificGame",
      inputSchema: gameIdSchema,
      handler: (input) => run(gameIdSchema, input, async (parsed): Promise<Game> => client.specificGame(parsed.gameId)),
    },
    {
      name: "all_players",
      description: "Search or list NBA players from GET /api/v1/players.",
      method: "GET",
      path: "/api/v1/players",
      operationId: "allPlayersSearch",
      inputSchema: playersSchema,
      handler: (input) =>
        run(playersSchema, input, async (parsed): Promise<Paginated<Player>> =>
          client.allPlayers({ search: parsed.search, perPage: parsed.perPage, cursor: parsed.cursor })
        ),
    },
    {
      name: "specific_player",
      description: "Fetch a single NBA player by id from GET /api/v1/players/{id}.",
      method: "GET",
      path: "/api/v1/players/237",
      operationId: "specificPlayer",
      inputSchema: playerIdSchema,
      handler: (input) =>
        run(playerIdSchema, input, async (parsed): Promise<Player> => client.specificPlayer(parsed.playerId)),
    },
    {
      name: "all_stats",
      description: "List player stat lines, optionally filtered by seasons and player ids, from GET /api/v1/stats.",
      method: "GET",
      path: "/api/v1/stats",
      operationId: "allStatsExampleParameters",
      inputSchema: statsSchema,
      handler: (input) =>
        run(statsSchema, input, async (parsed): Promise<Paginated<Stat>> =>
          client.allStats({ seasons: parsed.seasons, playerIds: parsed.playerIds, perPage: parsed.perPage, cursor: parsed.cursor })
        ),
    },
    {
      name: "all_teams",
      description: "List every NBA team from GET /api/v1/teams.",
      method: "GET",
      path: "/api/v1/teams",
      operationId: "allTeams",
      inputSchema: emptySchema,
      handler: (input) => run(emptySchema, input, async (): Promise<Paginated<Team>> => client.allTeams()),
    },
    {
      name: "specific_team",
      description: "Fetch a single NBA team by id from GET /api/v1/teams/{id}.",
      method: "GET",
      path: "/api/v1/teams/1",
      operationId: "specificTeam",
      inputSchema: teamIdSchema,
      handler: (input) => run(teamIdSchema, input, async (parsed): Promise<Team> => client.specificTeam(parsed.teamId)),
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
    listTools: () => tools.map((tool) => ({ name: tool.name, description: tool.description, inputSchema: tool.inputSchema })),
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
