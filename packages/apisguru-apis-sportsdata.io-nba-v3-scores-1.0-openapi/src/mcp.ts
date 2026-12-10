import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type Game,
  type News,
  type Player,
  type PlayerBasic,
  type Referee,
  type ScheduleBasic,
  type ScoreBasic,
  type Season,
  type Stadium,
  type Standing,
  type Team,
  type TeamDepthChart,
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

/** Semantic MCP server exposing every operation of the NBA v3 Scores API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-sportsdata.io-nba-v3-scores-1.0-openapi";
const SERVER_VERSION = "1.0.0";

const formatSchema = z
  .enum(["XML", "JSON", "xml", "json"])
  .optional()
  .describe("Desired response format. Valid entries are XML or JSON. Defaults to JSON.");

const seasonSchema = z
  .string()
  .min(1)
  .describe("Year of the season with optional season type, e.g. 2018, 2018PRE, 2018POST, 2018STAR.");

const dateSchema = z.string().min(1).describe("Date of the game(s) or news, e.g. 2015-JUL-31.");

const teamSchema = z.string().min(1).describe("Team abbreviation, e.g. PHI or BKN.");

const playerIdSchema = z.string().min(1).describe("Unique FantasyData player id, e.g. 20000571.");

const formatOnly = z.object({ format: formatSchema }).strict();
const seasonParams = z.object({ format: formatSchema, season: seasonSchema }).strict();
const dateParams = z.object({ format: formatSchema, date: dateSchema }).strict();
const teamParams = z.object({ format: formatSchema, team: teamSchema }).strict();
const playerIdParams = z.object({ format: formatSchema, playerid: playerIdSchema }).strict();
const teamGameLogsParams = z
  .object({
    format: formatSchema,
    season: seasonSchema,
    teamid: z.string().min(1).describe("Unique id of the team, e.g. 8."),
    numberofgames: z.string().min(1).describe("How many games to return, e.g. all, 10, 25."),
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
      name: "teams_all",
      description: "List every NBA team (active or not) from GET /{format}/AllTeams.",
      method: "GET",
      path: "/{format}/AllTeams",
      operationId: "TeamsAll",
      inputSchema: formatOnly,
      handler: (input) =>
        run(formatOnly, input, async (parsed): Promise<Team[]> => client.teamsAll({ format: parsed.format })),
    },
    {
      name: "are_games_in_progress",
      description:
        "Return true when at least one game is being played right now, from GET /{format}/AreAnyGamesInProgress.",
      method: "GET",
      path: "/{format}/AreAnyGamesInProgress",
      operationId: "AreGamesInProgress",
      inputSchema: formatOnly,
      handler: (input) =>
        run(
          formatOnly,
          input,
          async (parsed): Promise<boolean> => client.areGamesInProgress({ format: parsed.format })
        ),
    },
    {
      name: "current_season",
      description: "Describe the current season from GET /{format}/CurrentSeason.",
      method: "GET",
      path: "/{format}/CurrentSeason",
      operationId: "CurrentSeason",
      inputSchema: formatOnly,
      handler: (input) =>
        run(formatOnly, input, async (parsed): Promise<Season> => client.currentSeason({ format: parsed.format })),
    },
    {
      name: "depth_charts",
      description: "Return the depth charts of every team from GET /{format}/DepthCharts.",
      method: "GET",
      path: "/{format}/DepthCharts",
      operationId: "DepthCharts",
      inputSchema: formatOnly,
      handler: (input) =>
        run(
          formatOnly,
          input,
          async (parsed): Promise<TeamDepthChart[]> => client.depthCharts({ format: parsed.format })
        ),
    },
    {
      name: "free_agents",
      description: "Return the details of every free agent from GET /{format}/FreeAgents.",
      method: "GET",
      path: "/{format}/FreeAgents",
      operationId: "PlayerDetailsByFreeAgent",
      inputSchema: formatOnly,
      handler: (input) =>
        run(formatOnly, input, async (parsed): Promise<Player[]> => client.freeAgents({ format: parsed.format })),
    },
    {
      name: "schedules",
      description: "Return the full game schedule of a season from GET /{format}/Games/{season}.",
      method: "GET",
      path: "/{format}/Games/{season}",
      operationId: "Schedules",
      inputSchema: seasonParams,
      handler: (input) =>
        run(
          seasonParams,
          input,
          async (parsed): Promise<Game[]> => client.schedules({ format: parsed.format, season: parsed.season })
        ),
    },
    {
      name: "games_by_date",
      description: "Return the games played on a date from GET /{format}/GamesByDate/{date}.",
      method: "GET",
      path: "/{format}/GamesByDate/{date}",
      operationId: "GamesByDate",
      inputSchema: dateParams,
      handler: (input) =>
        run(
          dateParams,
          input,
          async (parsed): Promise<Game[]> => client.gamesByDate({ format: parsed.format, date: parsed.date })
        ),
    },
    {
      name: "news",
      description: "Return the latest league news from GET /{format}/News.",
      method: "GET",
      path: "/{format}/News",
      operationId: "News",
      inputSchema: formatOnly,
      handler: (input) =>
        run(formatOnly, input, async (parsed): Promise<News[]> => client.news({ format: parsed.format })),
    },
    {
      name: "news_by_date",
      description: "Return the news published on a date from GET /{format}/NewsByDate/{date}.",
      method: "GET",
      path: "/{format}/NewsByDate/{date}",
      operationId: "NewsByDate",
      inputSchema: dateParams,
      handler: (input) =>
        run(
          dateParams,
          input,
          async (parsed): Promise<News[]> => client.newsByDate({ format: parsed.format, date: parsed.date })
        ),
    },
    {
      name: "news_by_player",
      description: "Return the news mentioning a player from GET /{format}/NewsByPlayerID/{playerid}.",
      method: "GET",
      path: "/{format}/NewsByPlayerID/{playerid}",
      operationId: "NewsByPlayer",
      inputSchema: playerIdParams,
      handler: (input) =>
        run(
          playerIdParams,
          input,
          async (parsed): Promise<News[]> =>
            client.newsByPlayer({ format: parsed.format, playerid: parsed.playerid })
        ),
    },
    {
      name: "player_details_by_player",
      description: "Return the details of one player from GET /{format}/Player/{playerid}.",
      method: "GET",
      path: "/{format}/Player/{playerid}",
      operationId: "PlayerDetailsByPlayer",
      inputSchema: playerIdParams,
      handler: (input) =>
        run(
          playerIdParams,
          input,
          async (parsed): Promise<Player> =>
            client.playerDetailsByPlayer({ format: parsed.format, playerid: parsed.playerid })
        ),
    },
    {
      name: "players_active",
      description: "Return the details of every active player from GET /{format}/Players.",
      method: "GET",
      path: "/{format}/Players",
      operationId: "PlayerDetailsByActive",
      inputSchema: formatOnly,
      handler: (input) =>
        run(formatOnly, input, async (parsed): Promise<Player[]> => client.playersActive({ format: parsed.format })),
    },
    {
      name: "players_by_team",
      description: "Return the active players of one team from GET /{format}/Players/{team}.",
      method: "GET",
      path: "/{format}/Players/{team}",
      operationId: "PlayersByTeam",
      inputSchema: teamParams,
      handler: (input) =>
        run(
          teamParams,
          input,
          async (parsed): Promise<Player[]> => client.playersByTeam({ format: parsed.format, team: parsed.team })
        ),
    },
    {
      name: "players_by_team_basic",
      description: "Return the trimmed active players of one team from GET /{format}/PlayersBasic/{team}.",
      method: "GET",
      path: "/{format}/PlayersBasic/{team}",
      operationId: "PlayersByTeamBasic",
      inputSchema: teamParams,
      handler: (input) =>
        run(
          teamParams,
          input,
          async (parsed): Promise<PlayerBasic[]> =>
            client.playersByTeamBasic({ format: parsed.format, team: parsed.team })
        ),
    },
    {
      name: "referees",
      description: "Return the full list of NBA referees from GET /{format}/Referees.",
      method: "GET",
      path: "/{format}/Referees",
      operationId: "Referees",
      inputSchema: formatOnly,
      handler: (input) =>
        run(formatOnly, input, async (parsed): Promise<Referee[]> => client.referees({ format: parsed.format })),
    },
    {
      name: "schedules_basic",
      description: "Return the trimmed schedule of a season from GET /{format}/SchedulesBasic/{season}.",
      method: "GET",
      path: "/{format}/SchedulesBasic/{season}",
      operationId: "SchedulesBasic",
      inputSchema: seasonParams,
      handler: (input) =>
        run(
          seasonParams,
          input,
          async (parsed): Promise<ScheduleBasic[]> =>
            client.schedulesBasic({ format: parsed.format, season: parsed.season })
        ),
    },
    {
      name: "games_by_date_basic",
      description: "Return the trimmed scores of a date from GET /{format}/ScoresBasic/{date}.",
      method: "GET",
      path: "/{format}/ScoresBasic/{date}",
      operationId: "GamesByDateBasic",
      inputSchema: dateParams,
      handler: (input) =>
        run(
          dateParams,
          input,
          async (parsed): Promise<ScoreBasic[]> =>
            client.gamesByDateBasic({ format: parsed.format, date: parsed.date })
        ),
    },
    {
      name: "stadiums",
      description: "Return every NBA arena from GET /{format}/Stadiums.",
      method: "GET",
      path: "/{format}/Stadiums",
      operationId: "Stadiums",
      inputSchema: formatOnly,
      handler: (input) =>
        run(formatOnly, input, async (parsed): Promise<Stadium[]> => client.stadiums({ format: parsed.format })),
    },
    {
      name: "standings",
      description: "Return the standings of a season from GET /{format}/Standings/{season}.",
      method: "GET",
      path: "/{format}/Standings/{season}",
      operationId: "Standings",
      inputSchema: seasonParams,
      handler: (input) =>
        run(
          seasonParams,
          input,
          async (parsed): Promise<Standing[]> => client.standings({ format: parsed.format, season: parsed.season })
        ),
    },
    {
      name: "team_game_stats_by_date",
      description: "Return the team box scores of a date from GET /{format}/TeamGameStatsByDate/{date}.",
      method: "GET",
      path: "/{format}/TeamGameStatsByDate/{date}",
      operationId: "TeamGameStatsByDate",
      inputSchema: dateParams,
      handler: (input) =>
        run(
          dateParams,
          input,
          async (parsed): Promise<TeamGame[]> =>
            client.teamGameStatsByDate({ format: parsed.format, date: parsed.date })
        ),
    },
    {
      name: "team_game_logs_by_season",
      description:
        "Return the game by game log of total team statistics from GET /{format}/TeamGameStatsBySeason/{season}/{teamid}/{numberofgames}.",
      method: "GET",
      path: "/{format}/TeamGameStatsBySeason/{season}/{teamid}/{numberofgames}",
      operationId: "TeamGameLogsBySeason",
      inputSchema: teamGameLogsParams,
      handler: (input) =>
        run(
          teamGameLogsParams,
          input,
          async (parsed): Promise<TeamGame[]> =>
            client.teamGameLogsBySeason({
              format: parsed.format,
              season: parsed.season,
              teamid: parsed.teamid,
              numberofgames: parsed.numberofgames,
            })
        ),
    },
    {
      name: "team_season_stats",
      description: "Return the team season statistics from GET /{format}/TeamSeasonStats/{season}.",
      method: "GET",
      path: "/{format}/TeamSeasonStats/{season}",
      operationId: "TeamSeasonStats",
      inputSchema: seasonParams,
      handler: (input) =>
        run(
          seasonParams,
          input,
          async (parsed): Promise<TeamSeason[]> =>
            client.teamSeasonStats({ format: parsed.format, season: parsed.season })
        ),
    },
    {
      name: "teams_active",
      description: "Return the active NBA teams from GET /{format}/teams.",
      method: "GET",
      path: "/{format}/teams",
      operationId: "TeamsActive",
      inputSchema: formatOnly,
      handler: (input) =>
        run(formatOnly, input, async (parsed): Promise<Team[]> => client.teamsActive({ format: parsed.format })),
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
