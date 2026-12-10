import { z } from "zod";
import { ApiError, OrchidClient, type ClientOptions, type Format } from "./client";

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

/** Semantic MCP server exposing every operation of the Soccer v3 Scores API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-sportsdata.io-soccer-v3-scores-1.0-openapi";
const SERVER_VERSION = "1.0.0";

const formatSchema = z
  .enum(["json", "xml"])
  .optional()
  .describe("Desired response format, JSON (default) or XML");

const baseShape = { format: formatSchema } as const;

const competitionSchema = z
  .union([z.string().min(1), z.number().int()])
  .describe("Competition id or key, e.g. EPL, MLS, 1 or 8");

const dateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Expected an ISO date such as 2017-02-27")
  .describe("The date of the game(s), e.g. 2017-02-27");

const teamIdSchema = z
  .union([z.string().min(1), z.number().int()])
  .describe("Unique FantasyData team id, e.g. 516");

const playerIdSchema = z
  .union([z.string().min(1), z.number().int()])
  .describe("Unique FantasyData player id, e.g. 90026231");

const roundIdSchema = z
  .union([z.string().min(1), z.number().int()])
  .describe("Unique FantasyData round id found in the competition hierarchy, e.g. 1");

const seasonIdSchema = z
  .union([z.string().min(1), z.number().int()])
  .describe("Unique FantasyData season id found in the competition hierarchy, e.g. 1");

const daysSchema = z
  .union([z.string().regex(/^\d+$/), z.number().int().min(1).max(30)])
  .describe("Days since the membership changed, 1 to 30");

function params<Shape extends z.ZodRawShape>(shape: Shape): z.ZodObject<{ format: typeof formatSchema } & Shape> {
  return z.object({ ...baseShape, ...shape }).strict();
}

const noParamsSchema = params({});
const competitionParamsSchema = params({ competition: competitionSchema });
const dateParamsSchema = params({ date: dateSchema });
const teamParamsSchema = params({ teamid: teamIdSchema });
const playerParamsSchema = params({ playerid: playerIdSchema });
const roundParamsSchema = params({ roundid: roundIdSchema });
const seasonParamsSchema = params({ seasonid: seasonIdSchema });
const daysParamsSchema = params({ days: daysSchema });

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

function run<Schema extends z.ZodTypeAny, Out>(
  schema: Schema,
  input: unknown,
  execute: (parsed: z.infer<Schema>) => Promise<Out>
): Promise<McpToolResult> {
  let parsed: z.infer<Schema>;
  try {
    parsed = schema.parse(input);
  } catch (error) {
    return Promise.resolve(errorResult(error));
  }
  return execute(parsed).then(textResult, errorResult);
}

function callOptions(parsed: { format?: Format }): { format?: Format } {
  return parsed.format === undefined ? {} : { format: parsed.format };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "active_memberships",
      description: "List every active player membership (player registered on a team).",
      method: "GET",
      path: "/{format}/ActiveMemberships",
      operationId: "MembershipsActive",
      inputSchema: noParamsSchema,
      handler: (input) =>
        run(noParamsSchema, input, (parsed) => client.activeMemberships(callOptions(parsed))),
    },
    {
      name: "areas",
      description: "List the areas (countries) that group soccer competitions.",
      method: "GET",
      path: "/{format}/Areas",
      operationId: "AreasCountries",
      inputSchema: noParamsSchema,
      handler: (input) => run(noParamsSchema, input, (parsed) => client.areas(callOptions(parsed))),
    },
    {
      name: "canceled_memberships",
      description: "List memberships that have been canceled.",
      method: "GET",
      path: "/{format}/CanceledMemberships",
      operationId: "CanceledMemberships",
      inputSchema: noParamsSchema,
      handler: (input) =>
        run(noParamsSchema, input, (parsed) => client.canceledMemberships(callOptions(parsed))),
    },
    {
      name: "competition_details",
      description: "Fetch one competition with its current season, games and teams.",
      method: "GET",
      path: "/{format}/CompetitionDetails/{competition}",
      operationId: "CompetitionFixturesLeagueDetails",
      inputSchema: competitionParamsSchema,
      handler: (input) =>
        run(competitionParamsSchema, input, (parsed) =>
          client.competitionDetails(parsed.competition, callOptions(parsed))
        ),
    },
    {
      name: "competition_hierarchy",
      description: "Fetch the competition hierarchy (areas, competitions, seasons and rounds).",
      method: "GET",
      path: "/{format}/CompetitionHierarchy",
      operationId: "CompetitionHierarchyLeagueHierarchy",
      inputSchema: noParamsSchema,
      handler: (input) =>
        run(noParamsSchema, input, (parsed) => client.competitionHierarchy(callOptions(parsed))),
    },
    {
      name: "competitions",
      description: "List every soccer competition (league) available in the API.",
      method: "GET",
      path: "/{format}/Competitions",
      operationId: "CompetitionsLeagues",
      inputSchema: noParamsSchema,
      handler: (input) => run(noParamsSchema, input, (parsed) => client.competitions(callOptions(parsed))),
    },
    {
      name: "games_by_date",
      description: "List the games played on a given date.",
      method: "GET",
      path: "/{format}/GamesByDate/{date}",
      operationId: "GamesByDate",
      inputSchema: dateParamsSchema,
      handler: (input) =>
        run(dateParamsSchema, input, (parsed) => client.gamesByDate(parsed.date, callOptions(parsed))),
    },
    {
      name: "historical_memberships",
      description: "List every historical player membership.",
      method: "GET",
      path: "/{format}/HistoricalMemberships",
      operationId: "MembershipsHistorical",
      inputSchema: noParamsSchema,
      handler: (input) =>
        run(noParamsSchema, input, (parsed) => client.historicalMemberships(callOptions(parsed))),
    },
    {
      name: "historical_memberships_by_competition",
      description: "List the historical memberships registered for one competition.",
      method: "GET",
      path: "/{format}/HistoricalMembershipsByCompetition/{competition}",
      operationId: "MembershipsByCompetitionHistorical",
      inputSchema: competitionParamsSchema,
      handler: (input) =>
        run(competitionParamsSchema, input, (parsed) =>
          client.historicalMembershipsByCompetition(parsed.competition, callOptions(parsed))
        ),
    },
    {
      name: "historical_memberships_by_team",
      description: "List the historical memberships registered for one team.",
      method: "GET",
      path: "/{format}/HistoricalMembershipsByTeam/{teamid}",
      operationId: "MembershipsByTeamHistorical",
      inputSchema: teamParamsSchema,
      handler: (input) =>
        run(teamParamsSchema, input, (parsed) =>
          client.historicalMembershipsByTeam(parsed.teamid, callOptions(parsed))
        ),
    },
    {
      name: "memberships_by_competition",
      description: "List the active memberships registered for one competition.",
      method: "GET",
      path: "/{format}/MembershipsByCompetition/{competition}",
      operationId: "MembershipsByCompetitionActive",
      inputSchema: competitionParamsSchema,
      handler: (input) =>
        run(competitionParamsSchema, input, (parsed) =>
          client.membershipsByCompetition(parsed.competition, callOptions(parsed))
        ),
    },
    {
      name: "memberships_by_team",
      description: "List the active memberships registered for one team.",
      method: "GET",
      path: "/{format}/MembershipsByTeam/{teamid}",
      operationId: "MembershipsByTeamActive",
      inputSchema: teamParamsSchema,
      handler: (input) =>
        run(teamParamsSchema, input, (parsed) => client.membershipsByTeam(parsed.teamid, callOptions(parsed))),
    },
    {
      name: "player",
      description: "Fetch a single player profile by player id.",
      method: "GET",
      path: "/{format}/Player/{playerid}",
      operationId: "Player",
      inputSchema: playerParamsSchema,
      handler: (input) =>
        run(playerParamsSchema, input, (parsed) => client.player(parsed.playerid, callOptions(parsed))),
    },
    {
      name: "players",
      description: "List every soccer player known to the API.",
      method: "GET",
      path: "/{format}/Players",
      operationId: "Players",
      inputSchema: noParamsSchema,
      handler: (input) => run(noParamsSchema, input, (parsed) => client.players(callOptions(parsed))),
    },
    {
      name: "players_by_team",
      description: "List the players of the roster of one team.",
      method: "GET",
      path: "/{format}/PlayersByTeam/{teamid}",
      operationId: "PlayersByTeam",
      inputSchema: teamParamsSchema,
      handler: (input) =>
        run(teamParamsSchema, input, (parsed) => client.playersByTeam(parsed.teamid, callOptions(parsed))),
    },
    {
      name: "recently_changed_memberships",
      description: "List the memberships updated within the last N days (1 to 30).",
      method: "GET",
      path: "/{format}/RecentlyChangedMemberships/{days}",
      operationId: "MembershipsRecentlyChanged",
      inputSchema: daysParamsSchema,
      handler: (input) =>
        run(daysParamsSchema, input, (parsed) =>
          client.recentlyChangedMemberships(parsed.days, callOptions(parsed))
        ),
    },
    {
      name: "schedule",
      description: "Fetch the schedule of games for one round.",
      method: "GET",
      path: "/{format}/Schedule/{roundid}",
      operationId: "Schedule",
      inputSchema: roundParamsSchema,
      handler: (input) =>
        run(roundParamsSchema, input, (parsed) => client.schedule(parsed.roundid, callOptions(parsed))),
    },
    {
      name: "season_teams",
      description: "List the teams registered for one season.",
      method: "GET",
      path: "/{format}/SeasonTeams/{seasonid}",
      operationId: "SeasonTeams",
      inputSchema: seasonParamsSchema,
      handler: (input) =>
        run(seasonParamsSchema, input, (parsed) => client.seasonTeams(parsed.seasonid, callOptions(parsed))),
    },
    {
      name: "standings",
      description: "Fetch the league table (standings) of one round.",
      method: "GET",
      path: "/{format}/Standings/{roundid}",
      operationId: "Standings",
      inputSchema: roundParamsSchema,
      handler: (input) =>
        run(roundParamsSchema, input, (parsed) => client.standings(parsed.roundid, callOptions(parsed))),
    },
    {
      name: "team_game_stats_by_date",
      description: "Fetch aggregated team statistics for the games played on a date.",
      method: "GET",
      path: "/{format}/TeamGameStatsByDate/{date}",
      operationId: "TeamGameStatsByDate",
      inputSchema: dateParamsSchema,
      handler: (input) =>
        run(dateParamsSchema, input, (parsed) =>
          client.teamGameStatsByDate(parsed.date, callOptions(parsed))
        ),
    },
    {
      name: "team_season_stats",
      description: "Fetch aggregated team statistics for one round of a season.",
      method: "GET",
      path: "/{format}/TeamSeasonStats/{roundid}",
      operationId: "TeamSeasonStats",
      inputSchema: roundParamsSchema,
      handler: (input) =>
        run(roundParamsSchema, input, (parsed) => client.teamSeasonStats(parsed.roundid, callOptions(parsed))),
    },
    {
      name: "teams",
      description: "List every soccer team (club) known to the API.",
      method: "GET",
      path: "/{format}/Teams",
      operationId: "Teams",
      inputSchema: noParamsSchema,
      handler: (input) => run(noParamsSchema, input, (parsed) => client.teams(callOptions(parsed))),
    },
    {
      name: "upcoming_schedule_by_player",
      description: "Fetch the upcoming games of one player.",
      method: "GET",
      path: "/{format}/UpcomingScheduleByPlayer/{playerid}",
      operationId: "UpcomingScheduleByPlayer",
      inputSchema: playerParamsSchema,
      handler: (input) =>
        run(playerParamsSchema, input, (parsed) =>
          client.upcomingScheduleByPlayer(parsed.playerid, callOptions(parsed))
        ),
    },
    {
      name: "venues",
      description: "List every stadium (venue) known to the API.",
      method: "GET",
      path: "/{format}/Venues",
      operationId: "Venues",
      inputSchema: noParamsSchema,
      handler: (input) => run(noParamsSchema, input, (parsed) => client.venues(callOptions(parsed))),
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
