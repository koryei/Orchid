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

/** Semantic MCP server exposing every operation of the CS:GO v3 Scores API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-sportsdata.io-csgo-v3-scores-1.0-openapi";
const SERVER_VERSION = "1.0.0";

const formatSchema = z
  .enum(["json", "xml"])
  .default("json")
  .describe("Desired response format (json or xml) substituted into the {format} path segment");

const teamIdSchema = z
  .string()
  .min(1)
  .describe("Unique FantasyData Team ID, e.g. 100000001, as a path segment");

const playerIdSchema = z
  .string()
  .min(1)
  .describe("Unique FantasyData Player ID, e.g. 100000576, as a path segment");

const roundIdSchema = z
  .string()
  .min(1)
  .describe("Unique FantasyData Round ID found in Competitions / Competition Details, e.g. 100000138");

const seasonIdSchema = z
  .string()
  .min(1)
  .describe("Unique FantasyData Season ID found in Competitions / Competition Details, e.g. 100000023");

const competitionIdSchema = z
  .string()
  .min(1)
  .describe("A CS:GO competition/league unique CompetitionId, e.g. 100000009");

const dateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .describe("The date of the game(s) in YYYY-MM-DD form, e.g. 2018-01-13");

const formatOnly = z.object({ format: formatSchema }).strict();
const byTeam = z.object({ teamid: teamIdSchema, format: formatSchema }).strict();
const byRound = z.object({ roundid: roundIdSchema, format: formatSchema }).strict();

function textResult(data: unknown): McpToolResult {
  return { content: [{ type: "text", text: JSON.stringify(data) }] };
}

function errorResult(error: unknown): McpToolResult {
  if (error instanceof ApiError) {
    return { content: [{ type: "text", text: `${error.status}: ${error.message}` }], isError: true };
  }
  const message = error instanceof Error ? error.message : "Unknown error";
  return { content: [{ type: "text", text: message }], isError: true };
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

/** Build the MCP tool catalogue bound to a specific SDK client (one tool per OpenAPI operation). */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "memberships_active",
      description: "Memberships (Active): active player membership rows from GET /{format}/ActiveMemberships.",
      method: "GET",
      path: "/{format}/ActiveMemberships",
      operationId: "MembershipsActive",
      inputSchema: formatOnly,
      handler: (input) =>
        run(formatOnly, input, async (parsed): Promise<unknown> => client.membershipsActive(parsed.format)),
    },
    {
      name: "areas_countries",
      description: "Areas (Countries): every country/area record from GET /{format}/Areas.",
      method: "GET",
      path: "/{format}/Areas",
      operationId: "AreasCountries",
      inputSchema: formatOnly,
      handler: (input) =>
        run(formatOnly, input, async (parsed): Promise<unknown> => client.areasCountries(parsed.format)),
    },
    {
      name: "competition_fixtures_league_details",
      description:
        "Competition Fixtures (League Details): seasons, games and teams of one competition from GET /{format}/CompetitionDetails/{competitionid}.",
      method: "GET",
      path: "/{format}/CompetitionDetails/{competitionid}",
      operationId: "CompetitionFixturesLeagueDetails",
      inputSchema: z.object({ competitionid: competitionIdSchema, format: formatSchema }).strict(),
      handler: (input) =>
        run(
          z.object({ competitionid: competitionIdSchema, format: formatSchema }).strict(),
          input,
          async (parsed): Promise<unknown> =>
            client.competitionFixturesLeagueDetails(parsed.competitionid, parsed.format)
        ),
    },
    {
      name: "competitions_leagues",
      description: "Competitions (Leagues): every CS:GO competition from GET /{format}/Competitions.",
      method: "GET",
      path: "/{format}/Competitions",
      operationId: "CompetitionsLeagues",
      inputSchema: formatOnly,
      handler: (input) =>
        run(formatOnly, input, async (parsed): Promise<unknown> => client.competitionsLeagues(parsed.format)),
    },
    {
      name: "games_by_date",
      description: "Games by Date: games played on a given date from GET /{format}/GamesByDate/{date}.",
      method: "GET",
      path: "/{format}/GamesByDate/{date}",
      operationId: "GamesByDate",
      inputSchema: z.object({ date: dateSchema, format: formatSchema }).strict(),
      handler: (input) =>
        run(
          z.object({ date: dateSchema, format: formatSchema }).strict(),
          input,
          async (parsed): Promise<unknown> => client.gamesByDate(parsed.date, parsed.format)
        ),
    },
    {
      name: "memberships_historical",
      description: "Memberships (Historical): all historical membership rows from GET /{format}/HistoricalMemberships.",
      method: "GET",
      path: "/{format}/HistoricalMemberships",
      operationId: "MembershipsHistorical",
      inputSchema: formatOnly,
      handler: (input) =>
        run(formatOnly, input, async (parsed): Promise<unknown> => client.membershipsHistorical(parsed.format)),
    },
    {
      name: "memberships_by_team_historical",
      description:
        "Memberships by Team (Historical): past memberships of one team from GET /{format}/HistoricalMembershipsByTeam/{teamid}.",
      method: "GET",
      path: "/{format}/HistoricalMembershipsByTeam/{teamid}",
      operationId: "MembershipsByTeamHistorical",
      inputSchema: byTeam,
      handler: (input) =>
        run(byTeam, input, async (parsed): Promise<unknown> =>
          client.membershipsByTeamHistorical(parsed.teamid, parsed.format)
        ),
    },
    {
      name: "memberships_by_team_active",
      description:
        "Memberships by Team (Active): current memberships of one team from GET /{format}/MembershipsByTeam/{teamid}.",
      method: "GET",
      path: "/{format}/MembershipsByTeam/{teamid}",
      operationId: "MembershipsByTeamActive",
      inputSchema: byTeam,
      handler: (input) =>
        run(byTeam, input, async (parsed): Promise<unknown> =>
          client.membershipsByTeamActive(parsed.teamid, parsed.format)
        ),
    },
    {
      name: "player",
      description: "Player: a single player by FantasyData player id from GET /{format}/Player/{playerid}.",
      method: "GET",
      path: "/{format}/Player/{playerid}",
      operationId: "Player",
      inputSchema: z.object({ playerid: playerIdSchema, format: formatSchema }).strict(),
      handler: (input) =>
        run(
          z.object({ playerid: playerIdSchema, format: formatSchema }).strict(),
          input,
          async (parsed): Promise<unknown> => client.player(parsed.playerid, parsed.format)
        ),
    },
    {
      name: "players",
      description: "Players: every CS:GO player from GET /{format}/Players.",
      method: "GET",
      path: "/{format}/Players",
      operationId: "Players",
      inputSchema: formatOnly,
      handler: (input) => run(formatOnly, input, async (parsed): Promise<unknown> => client.players(parsed.format)),
    },
    {
      name: "players_by_team",
      description: "Players by Team: roster of one team from GET /{format}/PlayersByTeam/{teamid}.",
      method: "GET",
      path: "/{format}/PlayersByTeam/{teamid}",
      operationId: "PlayersByTeam",
      inputSchema: byTeam,
      handler: (input) =>
        run(byTeam, input, async (parsed): Promise<unknown> => client.playersByTeam(parsed.teamid, parsed.format)),
    },
    {
      name: "schedule",
      description: "Schedule: games of one round from GET /{format}/Schedule/{roundid}.",
      method: "GET",
      path: "/{format}/Schedule/{roundid}",
      operationId: "Schedule",
      inputSchema: byRound,
      handler: (input) =>
        run(byRound, input, async (parsed): Promise<unknown> => client.schedule(parsed.roundid, parsed.format)),
    },
    {
      name: "season_teams",
      description: "Season Teams: teams registered to one season from GET /{format}/SeasonTeams/{seasonid}.",
      method: "GET",
      path: "/{format}/SeasonTeams/{seasonid}",
      operationId: "SeasonTeams",
      inputSchema: z.object({ seasonid: seasonIdSchema, format: formatSchema }).strict(),
      handler: (input) =>
        run(
          z.object({ seasonid: seasonIdSchema, format: formatSchema }).strict(),
          input,
          async (parsed): Promise<unknown> => client.seasonTeams(parsed.seasonid, parsed.format)
        ),
    },
    {
      name: "standings",
      description: "Standings: group table of one round from GET /{format}/Standings/{roundid}.",
      method: "GET",
      path: "/{format}/Standings/{roundid}",
      operationId: "Standings",
      inputSchema: byRound,
      handler: (input) =>
        run(byRound, input, async (parsed): Promise<unknown> => client.standings(parsed.roundid, parsed.format)),
    },
    {
      name: "teams",
      description: "Teams: every CS:GO team from GET /{format}/Teams.",
      method: "GET",
      path: "/{format}/Teams",
      operationId: "Teams",
      inputSchema: formatOnly,
      handler: (input) => run(formatOnly, input, async (parsed): Promise<unknown> => client.teams(parsed.format)),
    },
    {
      name: "venues",
      description: "Venues: every venue from GET /{format}/Venues.",
      method: "GET",
      path: "/{format}/Venues",
      operationId: "Venues",
      inputSchema: formatOnly,
      handler: (input) => run(formatOnly, input, async (parsed): Promise<unknown> => client.venues(parsed.format)),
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
      tools.map((tool) => ({ name: tool.name, description: tool.description, inputSchema: tool.inputSchema })),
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

export type { ClientOptions, ApiKeyLocation, FetchLike } from "./client";
export type { Format } from "./client";
