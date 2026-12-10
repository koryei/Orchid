import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type Game,
  type News,
  type Player,
  type PlayerBasic,
  type ScheduleBasic,
  type ScoreBasic,
  type Season,
  type Stadium,
  type Standing,
  type Team,
  type TeamGame,
  type TeamSeason,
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

/** Semantic MCP server exposing every operation of the MLB v3 Scores API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-sportsdata.io-mlb-v3-scores-1.0-openapi";
const SERVER_VERSION = "0.0.1";

const seasonParam = z
  .string()
  .min(1)
  .describe("Year of the season with optional season type, e.g. 2018, 2018PRE, 2018POST, 2018STAR");

const dateParam = z.string().min(1).describe("Date of the game(s), e.g. 2017-JUL-31 or 2017-SEP-01");

const playerIdParam = z.string().min(1).describe("Unique FantasyData player ID, e.g. 10000507");

const teamParam = z.string().min(1).describe("Team abbreviation, e.g. SF or NYY");

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data);
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  if (error instanceof z.ZodError) {
    const issues = error.issues.map((issue) => `${issue.path.join(".") || "input"}: ${issue.message}`);
    return { content: [{ type: "text", text: `Invalid input: ${issues.join("; ")}` }], isError: true };
  }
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

type ToolSchema<Shape extends z.ZodRawShape> = z.ZodObject<Shape, "strict">;

interface ToolConfig<Shape extends z.ZodRawShape> {
  readonly name: string;
  readonly description: string;
  readonly path: string;
  readonly operationId: string;
  readonly shape: Shape;
  readonly execute: (client: OrchidClient, input: z.infer<ToolSchema<Shape>>) => Promise<unknown>;
}

function defineTool<Shape extends z.ZodRawShape>(
  client: OrchidClient,
  config: ToolConfig<Shape>
): McpTool<ToolSchema<Shape>> {
  const inputSchema: ToolSchema<Shape> = z.object(config.shape).strict();
  return {
    name: config.name,
    description: config.description,
    method: "GET",
    path: config.path,
    operationId: config.operationId,
    inputSchema,
    handler: (input) => run(inputSchema, input, (parsed) => config.execute(client, parsed)),
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client (100% of OpenAPI operations). */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    defineTool(client, {
      name: "teams_all",
      description: "Teams (All): every MLB team, active or not, from GET /{format}/AllTeams.",
      path: "/{format}/AllTeams",
      operationId: "TeamsAll",
      shape: {},
      execute: async (sdk): Promise<Team[]> => sdk.getTeamsAll(),
    }),
    defineTool(client, {
      name: "are_games_in_progress",
      description:
        "Are Games In Progress: true when at least one game is being played right now, from GET /{format}/AreAnyGamesInProgress.",
      path: "/{format}/AreAnyGamesInProgress",
      operationId: "AreGamesInProgress",
      shape: {},
      execute: async (sdk): Promise<boolean> => sdk.areGamesInProgress(),
    }),
    defineTool(client, {
      name: "current_season",
      description: "Current Season: the active season and season type, from GET /{format}/CurrentSeason.",
      path: "/{format}/CurrentSeason",
      operationId: "CurrentSeason",
      shape: {},
      execute: async (sdk): Promise<Season> => sdk.getCurrentSeason(),
    }),
    defineTool(client, {
      name: "free_agents",
      description: "Player Details by Free Agents: every free agent player, from GET /{format}/FreeAgents.",
      path: "/{format}/FreeAgents",
      operationId: "PlayerDetailsByFreeAgents",
      shape: {},
      execute: async (sdk): Promise<Player[]> => sdk.getFreeAgents(),
    }),
    defineTool(client, {
      name: "schedules",
      description: "Schedules: every game of a season, from GET /{format}/Games/{season}.",
      path: "/{format}/Games/{season}",
      operationId: "Schedules",
      shape: { season: seasonParam },
      execute: async (sdk, input): Promise<Game[]> => sdk.getSchedules(input.season),
    }),
    defineTool(client, {
      name: "games_by_date",
      description: "Games by Date: every game played on a date, from GET /{format}/GamesByDate/{date}.",
      path: "/{format}/GamesByDate/{date}",
      operationId: "GamesByDate",
      shape: { date: dateParam },
      execute: async (sdk, input): Promise<Game[]> => sdk.getGamesByDate(input.date),
    }),
    defineTool(client, {
      name: "news",
      description: "News: the latest MLB news items, from GET /{format}/News.",
      path: "/{format}/News",
      operationId: "News",
      shape: {},
      execute: async (sdk): Promise<News[]> => sdk.getNews(),
    }),
    defineTool(client, {
      name: "news_by_date",
      description: "News by Date: news published on a date, from GET /{format}/NewsByDate/{date}.",
      path: "/{format}/NewsByDate/{date}",
      operationId: "NewsByDate",
      shape: { date: dateParam },
      execute: async (sdk, input): Promise<News[]> => sdk.getNewsByDate(input.date),
    }),
    defineTool(client, {
      name: "news_by_player",
      description: "News by Player: news mentioning a player, from GET /{format}/NewsByPlayerID/{playerid}.",
      path: "/{format}/NewsByPlayerID/{playerid}",
      operationId: "NewsByPlayer",
      shape: { playerid: playerIdParam },
      execute: async (sdk, input): Promise<News[]> => sdk.getNewsByPlayer(input.playerid),
    }),
    defineTool(client, {
      name: "player_details_by_player",
      description: "Player Details by Player: one full player profile, from GET /{format}/Player/{playerid}.",
      path: "/{format}/Player/{playerid}",
      operationId: "PlayerDetailsByPlayer",
      shape: { playerid: playerIdParam },
      execute: async (sdk, input): Promise<Player> => sdk.getPlayer(input.playerid),
    }),
    defineTool(client, {
      name: "players",
      description: "Player Details by Active: every active player, from GET /{format}/Players.",
      path: "/{format}/Players",
      operationId: "PlayerDetailsByActive",
      shape: {},
      execute: async (sdk): Promise<Player[]> => sdk.getPlayers(),
    }),
    defineTool(client, {
      name: "players_by_team",
      description: "Players by Team: full player profiles for a team, from GET /{format}/Players/{team}.",
      path: "/{format}/Players/{team}",
      operationId: "PlayersByTeam",
      shape: { team: teamParam },
      execute: async (sdk, input): Promise<Player[]> => sdk.getPlayersByTeam(input.team),
    }),
    defineTool(client, {
      name: "players_by_team_basic",
      description:
        "Players by Team (Basic): compact player profiles for a team, from GET /{format}/PlayersBasic/{team}.",
      path: "/{format}/PlayersBasic/{team}",
      operationId: "PlayersByTeamBasic",
      shape: { team: teamParam },
      execute: async (sdk, input): Promise<PlayerBasic[]> => sdk.getPlayersByTeamBasic(input.team),
    }),
    defineTool(client, {
      name: "schedules_basic",
      description:
        "Schedules (Basic): compact schedule entries for a season, from GET /{format}/SchedulesBasic/{season}.",
      path: "/{format}/SchedulesBasic/{season}",
      operationId: "SchedulesBasic",
      shape: { season: seasonParam },
      execute: async (sdk, input): Promise<ScheduleBasic[]> => sdk.getSchedulesBasic(input.season),
    }),
    defineTool(client, {
      name: "games_by_date_basic",
      description:
        "Games by Date (Basic): compact scores for a date, from GET /{format}/ScoresBasic/{date}.",
      path: "/{format}/ScoresBasic/{date}",
      operationId: "GamesByDateBasic",
      shape: { date: dateParam },
      execute: async (sdk, input): Promise<ScoreBasic[]> => sdk.getScoresBasic(input.date),
    }),
    defineTool(client, {
      name: "stadiums",
      description: "Stadiums: every MLB stadium with capacity and geometry, from GET /{format}/Stadiums.",
      path: "/{format}/Stadiums",
      operationId: "Stadiums",
      shape: {},
      execute: async (sdk): Promise<Stadium[]> => sdk.getStadiums(),
    }),
    defineTool(client, {
      name: "standings",
      description: "Standings: division standings for a season, from GET /{format}/Standings/{season}.",
      path: "/{format}/Standings/{season}",
      operationId: "Standings",
      shape: { season: seasonParam },
      execute: async (sdk, input): Promise<Standing[]> => sdk.getStandings(input.season),
    }),
    defineTool(client, {
      name: "team_game_stats_by_date",
      description:
        "Team Game Stats by Date: per-team box score totals for a date, from GET /{format}/TeamGameStatsByDate/{date}.",
      path: "/{format}/TeamGameStatsByDate/{date}",
      operationId: "TeamGameStatsByDate",
      shape: { date: dateParam },
      execute: async (sdk, input): Promise<TeamGame[]> => sdk.getTeamGameStatsByDate(input.date),
    }),
    defineTool(client, {
      name: "team_game_logs_by_season",
      description:
        "Team Game Logs By Season: game-by-game team statistics, from GET /{format}/TeamGameStatsBySeason/{season}/{teamid}/{numberofgames}.",
      path: "/{format}/TeamGameStatsBySeason/{season}/{teamid}/{numberofgames}",
      operationId: "TeamGameLogsBySeason",
      shape: {
        season: seasonParam,
        teamid: z.string().min(1).describe("Unique ID of the team, e.g. 12"),
        numberofgames: z.string().min(1).describe("How many games to return, e.g. all, 10 or 25"),
      },
      execute: async (sdk, input): Promise<TeamGame[]> =>
        sdk.getTeamGameLogsBySeason(input.season, input.teamid, input.numberofgames),
    }),
    defineTool(client, {
      name: "team_season_stats",
      description:
        "Team Season Stats: aggregate team statistics for a season, from GET /{format}/TeamSeasonStats/{season}.",
      path: "/{format}/TeamSeasonStats/{season}",
      operationId: "TeamSeasonStats",
      shape: { season: seasonParam },
      execute: async (sdk, input): Promise<TeamSeason[]> => sdk.getTeamSeasonStats(input.season),
    }),
    defineTool(client, {
      name: "teams_active",
      description: "Teams (Active): every currently active MLB team, from GET /{format}/teams.",
      path: "/{format}/teams",
      operationId: "TeamsActive",
      shape: {},
      execute: async (sdk): Promise<Team[]> => sdk.getTeamsActive(),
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
