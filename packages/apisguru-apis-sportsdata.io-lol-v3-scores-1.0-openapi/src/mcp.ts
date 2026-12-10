import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type Area,
  type ClientOptions,
  type Competition,
  type CompetitionDetail,
  type Game,
  type Membership,
  type Player,
  type SeasonTeam,
  type Standing,
  type Team,
  type Venue,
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

/** Semantic MCP server exposing every operation of the LoL v3 Scores API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-sportsdata.io-lol-v3-scores-1.0-openapi";
const SERVER_VERSION = "1.0.0";

const formatSchema = z
  .enum(["json", "xml"])
  .optional()
  .describe("Desired response format: json (default) or xml");

const formatOnly = z.object({ format: formatSchema }).strict();

function idSchema(field: string, hint: string): z.ZodString {
  return z
    .string()
    .min(1)
    .regex(new RegExp("^[A-Za-z0-9_-]+$"), `${field} must be alphanumeric (dashes/underscores allowed)`)
    .describe(hint);
}

function withFormat<Shape extends z.ZodRawShape>(shape: Shape) {
  return z.object({ ...shape, format: formatSchema }).strict();
}

const competitionIdSchema = idSchema(
  "competitionid",
  "Unique LoL competition/league id, e.g. 100000009"
);
const teamIdSchema = idSchema("teamid", "Unique FantasyData team id, e.g. 100000001");
const playerIdSchema = idSchema("playerid", "Unique FantasyData player id, e.g. 100000576");
const roundIdSchema = idSchema("roundid", "Unique FantasyData round id, e.g. 100000138");
const seasonIdSchema = idSchema("seasonid", "Unique FantasyData season id, e.g. 100000023");
const dateSchema = idSchema("date", "Game date, e.g. 2018-01-13");

const competitionDetailsSchema = withFormat({ competitionid: competitionIdSchema });
const gamesByDateSchema = withFormat({ date: dateSchema });
const teamScopedSchema = withFormat({ teamid: teamIdSchema });
const playerSchema = withFormat({ playerid: playerIdSchema });
const scheduleSchema = withFormat({ roundid: roundIdSchema });
const seasonTeamsSchema = withFormat({ seasonid: seasonIdSchema });
const standingsSchema = withFormat({ roundid: roundIdSchema });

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
      name: "active_memberships",
      description:
        "List every active player membership across LoL teams from GET /{format}/ActiveMemberships.",
      method: "GET",
      path: "/{format}/ActiveMemberships",
      operationId: "MembershipsActive",
      inputSchema: formatOnly,
      handler: (input) =>
        run(formatOnly, input, (parsed): Promise<Membership[]> =>
          client.activeMemberships({ format: parsed.format })
        ),
    },
    {
      name: "areas",
      description: "List the countries/areas recognised by the LoL data provider from GET /{format}/Areas.",
      method: "GET",
      path: "/{format}/Areas",
      operationId: "AreasCountries",
      inputSchema: formatOnly,
      handler: (input) =>
        run(formatOnly, input, (parsed): Promise<Area[]> => client.areas({ format: parsed.format })),
    },
    {
      name: "competition_details",
      description:
        "Fetch one competition with its current season, games and teams from GET /{format}/CompetitionDetails/{competitionid}.",
      method: "GET",
      path: "/{format}/CompetitionDetails/{competitionid}",
      operationId: "CompetitionFixturesLeagueDetails",
      inputSchema: competitionDetailsSchema,
      handler: (input) =>
        run(competitionDetailsSchema, input, (parsed): Promise<CompetitionDetail> =>
          client.competitionDetails(parsed.competitionid, { format: parsed.format })
        ),
    },
    {
      name: "competitions",
      description: "List every LoL competition (league) with its seasons from GET /{format}/Competitions.",
      method: "GET",
      path: "/{format}/Competitions",
      operationId: "CompetitionsLeagues",
      inputSchema: formatOnly,
      handler: (input) =>
        run(formatOnly, input, (parsed): Promise<Competition[]> =>
          client.competitions({ format: parsed.format })
        ),
    },
    {
      name: "games_by_date",
      description: "List every LoL game played on a given date from GET /{format}/GamesByDate/{date}.",
      method: "GET",
      path: "/{format}/GamesByDate/{date}",
      operationId: "GamesByDate",
      inputSchema: gamesByDateSchema,
      handler: (input) =>
        run(gamesByDateSchema, input, (parsed): Promise<Game[]> =>
          client.gamesByDate(parsed.date, { format: parsed.format })
        ),
    },
    {
      name: "historical_memberships",
      description:
        "List historical (inactive) player memberships from GET /{format}/HistoricalMemberships.",
      method: "GET",
      path: "/{format}/HistoricalMemberships",
      operationId: "MembershipsHistorical",
      inputSchema: formatOnly,
      handler: (input) =>
        run(formatOnly, input, (parsed): Promise<Membership[]> =>
          client.historicalMemberships({ format: parsed.format })
        ),
    },
    {
      name: "historical_memberships_by_team",
      description:
        "List historical player memberships for one team from GET /{format}/HistoricalMembershipsByTeam/{teamid}.",
      method: "GET",
      path: "/{format}/HistoricalMembershipsByTeam/{teamid}",
      operationId: "MembershipsByTeamHistorical",
      inputSchema: teamScopedSchema,
      handler: (input) =>
        run(teamScopedSchema, input, (parsed): Promise<Membership[]> =>
          client.historicalMembershipsByTeam(parsed.teamid, { format: parsed.format })
        ),
    },
    {
      name: "memberships_by_team",
      description:
        "List active player memberships for one team from GET /{format}/MembershipsByTeam/{teamid}.",
      method: "GET",
      path: "/{format}/MembershipsByTeam/{teamid}",
      operationId: "MembershipsByTeamActive",
      inputSchema: teamScopedSchema,
      handler: (input) =>
        run(teamScopedSchema, input, (parsed): Promise<Membership[]> =>
          client.membershipsByTeam(parsed.teamid, { format: parsed.format })
        ),
    },
    {
      name: "player",
      description: "Fetch a single LoL player profile from GET /{format}/Player/{playerid}.",
      method: "GET",
      path: "/{format}/Player/{playerid}",
      operationId: "Player",
      inputSchema: playerSchema,
      handler: (input) =>
        run(playerSchema, input, (parsed): Promise<Player> =>
          client.player(parsed.playerid, { format: parsed.format })
        ),
    },
    {
      name: "players",
      description: "List every LoL player from GET /{format}/Players.",
      method: "GET",
      path: "/{format}/Players",
      operationId: "Players",
      inputSchema: formatOnly,
      handler: (input) =>
        run(formatOnly, input, (parsed): Promise<Player[]> => client.players({ format: parsed.format })),
    },
    {
      name: "players_by_team",
      description: "List the players of one team from GET /{format}/PlayersByTeam/{teamid}.",
      method: "GET",
      path: "/{format}/PlayersByTeam/{teamid}",
      operationId: "PlayersByTeam",
      inputSchema: teamScopedSchema,
      handler: (input) =>
        run(teamScopedSchema, input, (parsed): Promise<Player[]> =>
          client.playersByTeam(parsed.teamid, { format: parsed.format })
        ),
    },
    {
      name: "schedule",
      description: "List the games of one round from GET /{format}/Schedule/{roundid}.",
      method: "GET",
      path: "/{format}/Schedule/{roundid}",
      operationId: "Schedule",
      inputSchema: scheduleSchema,
      handler: (input) =>
        run(scheduleSchema, input, (parsed): Promise<Game[]> =>
          client.schedule(parsed.roundid, { format: parsed.format })
        ),
    },
    {
      name: "season_teams",
      description: "List the teams participating in one season from GET /{format}/SeasonTeams/{seasonid}.",
      method: "GET",
      path: "/{format}/SeasonTeams/{seasonid}",
      operationId: "SeasonTeams",
      inputSchema: seasonTeamsSchema,
      handler: (input) =>
        run(seasonTeamsSchema, input, (parsed): Promise<SeasonTeam[]> =>
          client.seasonTeams(parsed.seasonid, { format: parsed.format })
        ),
    },
    {
      name: "standings",
      description: "Fetch the standings table of one round from GET /{format}/Standings/{roundid}.",
      method: "GET",
      path: "/{format}/Standings/{roundid}",
      operationId: "Standings",
      inputSchema: standingsSchema,
      handler: (input) =>
        run(standingsSchema, input, (parsed): Promise<Standing[]> =>
          client.standings(parsed.roundid, { format: parsed.format })
        ),
    },
    {
      name: "teams",
      description: "List every LoL team from GET /{format}/Teams.",
      method: "GET",
      path: "/{format}/Teams",
      operationId: "Teams",
      inputSchema: formatOnly,
      handler: (input) =>
        run(formatOnly, input, (parsed): Promise<Team[]> => client.teams({ format: parsed.format })),
    },
    {
      name: "venues",
      description: "List every venue from GET /{format}/Venues.",
      method: "GET",
      path: "/{format}/Venues",
      operationId: "Venues",
      inputSchema: formatOnly,
      handler: (input) =>
        run(formatOnly, input, (parsed): Promise<Venue[]> => client.venues({ format: parsed.format })),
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
