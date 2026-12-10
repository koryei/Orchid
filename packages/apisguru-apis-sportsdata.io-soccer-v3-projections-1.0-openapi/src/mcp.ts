import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type DfsSlate,
  type Player,
  type PlayerGameProjection,
  type ResponseFormat,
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

/** Semantic MCP server exposing every operation of the Soccer v3 Projections API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-sportsdata.io-soccer-v3-projections-1.0-openapi";
const SERVER_VERSION = "1.0.0";

const formatSchema = z
  .enum(["json", "xml"])
  .optional()
  .describe("Desired response format; XML or JSON (default JSON)");

const dateSchema = z
  .string()
  .min(1)
  .max(40)
  .describe("The date of the game(s), e.g. 2020-02-18");

const competitionSchema = z
  .string()
  .min(1)
  .max(40)
  .describe(
    "An indication of a soccer competition/league: the CompetitionId or the Competition Key, e.g. EPL, 1, MLS, 8"
  );

const competitionIdSchema = z
  .string()
  .min(1)
  .max(40)
  .describe("The Competition Id, e.g. 3");

const playerIdSchema = z
  .string()
  .min(1)
  .max(40)
  .describe("Unique FantasyData Player ID, e.g. 90026231");

const dfsSlatesByDateSchema = z.object({ date: dateSchema, format: formatSchema }).strict();

const injuredPlayersSchema = z
  .object({ competition: competitionSchema, format: formatSchema })
  .strict();

const statsByCompetitionSchema = z
  .object({ competition: competitionSchema, date: dateSchema, format: formatSchema })
  .strict();

const statsByDateSchema = z.object({ date: dateSchema, format: formatSchema }).strict();

const statsByPlayerSchema = z
  .object({ date: dateSchema, playerId: playerIdSchema, format: formatSchema })
  .strict();

const upcomingSlatesSchema = z
  .object({ competitionId: competitionIdSchema, format: formatSchema })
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

function callOptions(format: ResponseFormat | undefined): { format?: ResponseFormat } {
  return format ? { format } : {};
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "dfs_slates_by_date",
      description:
        "List every DraftKings/FanDuel style DFS slate (games, players, salaries) scheduled for a given date (GET /{format}/DfsSlatesByDate/{date}).",
      method: "GET",
      path: "/{format}/DfsSlatesByDate/{date}",
      operationId: "DfsSlatesByDate",
      inputSchema: dfsSlatesByDateSchema,
      handler: (input) =>
        run(dfsSlatesByDateSchema, input, async (parsed): Promise<DfsSlate[]> =>
          client.dfsSlatesByDate(parsed.date, callOptions(parsed.format))
        ),
    },
    {
      name: "injured_players",
      description:
        "Return every currently injured soccer player for a competition together with injury details (GET /{format}/InjuredPlayers/{competition}).",
      method: "GET",
      path: "/{format}/InjuredPlayers/{competition}",
      operationId: "InjuredPlayersByCompetition",
      inputSchema: injuredPlayersSchema,
      handler: (input) =>
        run(injuredPlayersSchema, input, async (parsed): Promise<Player[]> =>
          client.injuredPlayers(parsed.competition, callOptions(parsed.format))
        ),
    },
    {
      name: "projected_player_game_stats_by_competition",
      description:
        "Projected player game box scores with DFS salaries for one competition on one date (GET /{format}/PlayerGameProjectionStatsByCompetition/{competition}/{date}).",
      method: "GET",
      path: "/{format}/PlayerGameProjectionStatsByCompetition/{competition}/{date}",
      operationId: "ProjectedPlayerGameStatsByCompetitionWDfsSalaries",
      inputSchema: statsByCompetitionSchema,
      handler: (input) =>
        run(statsByCompetitionSchema, input, async (parsed): Promise<PlayerGameProjection[]> =>
          client.projectedPlayerGameStatsByCompetition(
            parsed.competition,
            parsed.date,
            callOptions(parsed.format)
          )
        ),
    },
    {
      name: "projected_player_game_stats_by_date",
      description:
        "Projected player game box scores with DFS salaries for every game on one date (GET /{format}/PlayerGameProjectionStatsByDate/{date}).",
      method: "GET",
      path: "/{format}/PlayerGameProjectionStatsByDate/{date}",
      operationId: "ProjectedPlayerGameStatsByDateWDfsSalaries",
      inputSchema: statsByDateSchema,
      handler: (input) =>
        run(statsByDateSchema, input, async (parsed): Promise<PlayerGameProjection[]> =>
          client.projectedPlayerGameStatsByDate(parsed.date, callOptions(parsed.format))
        ),
    },
    {
      name: "projected_player_game_stats_by_player",
      description:
        "Projected game box score with DFS salaries for a single player on one date (GET /{format}/PlayerGameProjectionStatsByPlayer/{date}/{playerid}).",
      method: "GET",
      path: "/{format}/PlayerGameProjectionStatsByPlayer/{date}/{playerid}",
      operationId: "ProjectedPlayerGameStatsByPlayerWDfsSalaries",
      inputSchema: statsByPlayerSchema,
      handler: (input) =>
        run(statsByPlayerSchema, input, async (parsed): Promise<PlayerGameProjection[]> =>
          client.projectedPlayerGameStatsByPlayer(
            parsed.date,
            parsed.playerId,
            callOptions(parsed.format)
          )
        ),
    },
    {
      name: "upcoming_dfs_slates_by_competition",
      description:
        "List upcoming DFS slates for a competition, including their games and rostered players (GET /{format}/UpcomingDfsSlatesByCompetition/{competitionId}).",
      method: "GET",
      path: "/{format}/UpcomingDfsSlatesByCompetition/{competitionId}",
      operationId: "UpcomingDfsSlatesByCompetition",
      inputSchema: upcomingSlatesSchema,
      handler: (input) =>
        run(upcomingSlatesSchema, input, async (parsed): Promise<DfsSlate[]> =>
          client.upcomingDfsSlatesByCompetition(parsed.competitionId, callOptions(parsed.format))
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
