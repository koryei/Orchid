import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  redactSecrets,
  type ClientOptions,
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

/** Semantic MCP server exposing every operation of the LoL v3 Stats API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-sportsdata.io-lol-v3-stats-1.0-openapi";
const SERVER_VERSION = "1.0";

/** Maximum serialised size accepted for one tool input payload. */
export const MAX_TOOL_INPUT_BYTES = 4096;
/** Maximum nesting depth accepted for one tool input payload. */
export const MAX_TOOL_INPUT_DEPTH = 8;
/** Maximum accepted length of an MCP path/id parameter. */
export const MAX_TOOL_ID_LENGTH = 64;

const FORBIDDEN_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);
const ID_PATTERN = /^[A-Za-z0-9._~-]+$/;
const ENCODED_TRAVERSAL = /%2e|%2f|%5c|%00/i;

/** Reject prototype-polluting keys and excessive nesting in untrusted input. */
export function assertSafeStructure(value: unknown, depth = 0): void {
  if (depth > MAX_TOOL_INPUT_DEPTH) {
    throw new Error("Input nesting too deep");
  }
  if (Array.isArray(value)) {
    for (const entry of value) {
      assertSafeStructure(entry, depth + 1);
    }
    return;
  }
  if (value !== null && typeof value === "object") {
    for (const [key, entry] of Object.entries(value as Record<string, unknown>)) {
      if (FORBIDDEN_KEYS.has(key)) {
        throw new Error(`Prototype-polluting key rejected: ${key}`);
      }
      assertSafeStructure(entry, depth + 1);
    }
  }
}

/** Bound the serialised size of an input payload (anti-DoS). */
export function assertBoundedSize(value: unknown): void {
  const serialised = JSON.stringify(value) ?? "";
  if (serialised.length > MAX_TOOL_INPUT_BYTES) {
    throw new Error("Input payload too large");
  }
}

/** Reject path traversal, encoded separators and control characters in ids. */
export function isSafeId(value: string): boolean {
  if (value.length === 0 || value.length > MAX_TOOL_ID_LENGTH) {
    return false;
  }
  if (value.includes("..") || value.includes("/") || value.includes("\\")) {
    return false;
  }
  if (ENCODED_TRAVERSAL.test(value)) {
    return false;
  }
  return ID_PATTERN.test(value);
}

function hardened<Shape extends z.ZodRawShape>(shape: Shape): z.ZodEffects<z.ZodObject<Shape, "strict">> {
  return z
    .object(shape)
    .strict()
    .refine(
      (value: unknown) => {
        try {
          assertSafeStructure(value);
          assertBoundedSize(value);
          return true;
        } catch {
          return false;
        }
      },
      { message: "Unsafe input payload" }
    );
}

const formatSchema = z.enum(["json", "xml"]).optional().describe("Desired response format, defaults to json");

const idSchema = (label: string, example: string): z.ZodType<string> =>
  z
    .string()
    .min(1)
    .max(MAX_TOOL_ID_LENGTH)
    .refine(isSafeId, { message: `Invalid ${label}` })
    .describe(`${label}, e.g. ${example}`);

const emptySchema = hardened({ format: formatSchema });

const gameIdSchema = hardened({
  format: formatSchema,
  gameid: idSchema("Unique FantasyData Game ID", "100002649"),
});

const dateSchema = hardened({
  format: formatSchema,
  date: z
    .string()
    .min(1)
    .max(32)
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Invalid date")
    .describe("The date of the game(s), e.g. 2019-01-20"),
});

const competitionIdSchema = hardened({
  format: formatSchema,
  competitionid: idSchema("A LoL competition/league unique CompetitionId", "100000019"),
});

const teamIdSchema = hardened({
  format: formatSchema,
  teamid: idSchema("Unique FantasyData Team ID", "100000165"),
});

const playerIdSchema = hardened({
  format: formatSchema,
  playerid: idSchema("Unique FantasyData Player ID", "100001500"),
});

const roundIdSchema = hardened({
  format: formatSchema,
  roundid: idSchema("Unique FantasyData Round ID", "100000278"),
});

const seasonIdSchema = hardened({
  format: formatSchema,
  seasonid: idSchema("Unique FantasyData Season ID", "100000057"),
});

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data);
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  const safe = redactSecrets(message, []);
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${safe}` : safe }],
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
    assertSafeStructure(input);
    assertBoundedSize(input);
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

function tool<Schema extends z.ZodTypeAny, Out>(config: {
  name: string;
  description: string;
  path: string;
  operationId: string;
  inputSchema: Schema;
  execute: (parsed: z.infer<Schema>) => Promise<Out>;
}): McpTool<Schema> {
  return {
    name: config.name,
    description: config.description,
    method: "GET",
    path: config.path,
    operationId: config.operationId,
    inputSchema: config.inputSchema,
    handler: (input) => run(config.inputSchema, input, config.execute),
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    tool({
      name: "memberships_active",
      description: "List active player memberships from GET /{format}/ActiveMemberships.",
      path: "/{format}/ActiveMemberships",
      operationId: "MembershipsActive",
      inputSchema: emptySchema,
      execute: (parsed): Promise<Membership[]> => client.membershipsActive({ format: parsed.format }),
    }),
    tool({
      name: "areas_countries",
      description: "List areas (countries) recognised by the league from GET /{format}/Areas.",
      path: "/{format}/Areas",
      operationId: "AreasCountries",
      inputSchema: emptySchema,
      execute: (parsed) => client.areasCountries({ format: parsed.format }),
    }),
    tool({
      name: "box_score",
      description: "Fetch the full box score of a single game from GET /{format}/BoxScore/{gameid}.",
      path: "/{format}/BoxScore/{gameid}",
      operationId: "BoxScore",
      inputSchema: gameIdSchema,
      execute: (parsed) => client.boxScore({ format: parsed.format, gameid: parsed.gameid }),
    }),
    tool({
      name: "box_scores_by_date",
      description: "Fetch every box score played on a date from GET /{format}/BoxScores/{date}.",
      path: "/{format}/BoxScores/{date}",
      operationId: "BoxScoresByDate",
      inputSchema: dateSchema,
      execute: (parsed) => client.boxScoresByDate({ format: parsed.format, date: parsed.date }),
    }),
    tool({
      name: "champions",
      description: "List every champion with base stats from GET /{format}/Champions.",
      path: "/{format}/Champions",
      operationId: "Champions",
      inputSchema: emptySchema,
      execute: (parsed) => client.champions({ format: parsed.format }),
    }),
    tool({
      name: "competition_fixtures_league_details",
      description:
        "Fetch one competition with seasons, teams and games from GET /{format}/CompetitionDetails/{competitionid}.",
      path: "/{format}/CompetitionDetails/{competitionid}",
      operationId: "CompetitionFixturesLeagueDetails",
      inputSchema: competitionIdSchema,
      execute: (parsed): Promise<CompetitionDetail> =>
        client.competitionFixturesLeagueDetails({ format: parsed.format, competitionid: parsed.competitionid }),
    }),
    tool({
      name: "competitions_leagues",
      description: "List all competitions (leagues) from GET /{format}/Competitions.",
      path: "/{format}/Competitions",
      operationId: "CompetitionsLeagues",
      inputSchema: emptySchema,
      execute: (parsed) => client.competitionsLeagues({ format: parsed.format }),
    }),
    tool({
      name: "games_by_date",
      description: "List games scheduled on a date from GET /{format}/GamesByDate/{date}.",
      path: "/{format}/GamesByDate/{date}",
      operationId: "GamesByDate",
      inputSchema: dateSchema,
      execute: (parsed): Promise<Game[]> => client.gamesByDate({ format: parsed.format, date: parsed.date }),
    }),
    tool({
      name: "memberships_historical",
      description: "List historical player memberships from GET /{format}/HistoricalMemberships.",
      path: "/{format}/HistoricalMemberships",
      operationId: "MembershipsHistorical",
      inputSchema: emptySchema,
      execute: (parsed): Promise<Membership[]> => client.membershipsHistorical({ format: parsed.format }),
    }),
    tool({
      name: "memberships_by_team_historical",
      description: "List historical memberships of one team from GET /{format}/HistoricalMembershipsByTeam/{teamid}.",
      path: "/{format}/HistoricalMembershipsByTeam/{teamid}",
      operationId: "MembershipsByTeamHistorical",
      inputSchema: teamIdSchema,
      execute: (parsed): Promise<Membership[]> =>
        client.membershipsByTeamHistorical({ format: parsed.format, teamid: parsed.teamid }),
    }),
    tool({
      name: "items",
      description: "List in-game items with gold values from GET /{format}/Items.",
      path: "/{format}/Items",
      operationId: "Items",
      inputSchema: emptySchema,
      execute: (parsed) => client.items({ format: parsed.format }),
    }),
    tool({
      name: "memberships_by_team_active",
      description: "List active memberships of one team from GET /{format}/MembershipsByTeam/{teamid}.",
      path: "/{format}/MembershipsByTeam/{teamid}",
      operationId: "MembershipsByTeamActive",
      inputSchema: teamIdSchema,
      execute: (parsed): Promise<Membership[]> =>
        client.membershipsByTeamActive({ format: parsed.format, teamid: parsed.teamid }),
    }),
    tool({
      name: "player",
      description: "Fetch a single player by id from GET /{format}/Player/{playerid}.",
      path: "/{format}/Player/{playerid}",
      operationId: "Player",
      inputSchema: playerIdSchema,
      execute: (parsed): Promise<Player> => client.player({ format: parsed.format, playerid: parsed.playerid }),
    }),
    tool({
      name: "players",
      description: "List every player from GET /{format}/Players.",
      path: "/{format}/Players",
      operationId: "Players",
      inputSchema: emptySchema,
      execute: (parsed): Promise<Player[]> => client.players({ format: parsed.format }),
    }),
    tool({
      name: "players_by_team",
      description: "List the players of one team from GET /{format}/PlayersByTeam/{teamid}.",
      path: "/{format}/PlayersByTeam/{teamid}",
      operationId: "PlayersByTeam",
      inputSchema: teamIdSchema,
      execute: (parsed): Promise<Player[]> => client.playersByTeam({ format: parsed.format, teamid: parsed.teamid }),
    }),
    tool({
      name: "schedule",
      description: "List the games of a round from GET /{format}/Schedule/{roundid}.",
      path: "/{format}/Schedule/{roundid}",
      operationId: "Schedule",
      inputSchema: roundIdSchema,
      execute: (parsed): Promise<Game[]> => client.schedule({ format: parsed.format, roundid: parsed.roundid }),
    }),
    tool({
      name: "season_teams",
      description: "List the teams competing in a season from GET /{format}/SeasonTeams/{seasonid}.",
      path: "/{format}/SeasonTeams/{seasonid}",
      operationId: "SeasonTeams",
      inputSchema: seasonIdSchema,
      execute: (parsed): Promise<SeasonTeam[]> =>
        client.seasonTeams({ format: parsed.format, seasonid: parsed.seasonid }),
    }),
    tool({
      name: "spells",
      description: "List champion spells from GET /{format}/Spells.",
      path: "/{format}/Spells",
      operationId: "Spells",
      inputSchema: emptySchema,
      execute: (parsed) => client.spells({ format: parsed.format }),
    }),
    tool({
      name: "standings",
      description: "Fetch the standings of a round from GET /{format}/Standings/{roundid}.",
      path: "/{format}/Standings/{roundid}",
      operationId: "Standings",
      inputSchema: roundIdSchema,
      execute: (parsed): Promise<Standing[]> => client.standings({ format: parsed.format, roundid: parsed.roundid }),
    }),
    tool({
      name: "teams",
      description: "List every team from GET /{format}/Teams.",
      path: "/{format}/Teams",
      operationId: "Teams",
      inputSchema: emptySchema,
      execute: (parsed): Promise<Team[]> => client.teams({ format: parsed.format }),
    }),
    tool({
      name: "venues",
      description: "List every venue from GET /{format}/Venues.",
      path: "/{format}/Venues",
      operationId: "Venues",
      inputSchema: emptySchema,
      execute: (parsed): Promise<Venue[]> => client.venues({ format: parsed.format }),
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
      tools.map((entry) => ({ name: entry.name, description: entry.description, inputSchema: entry.inputSchema })),
    callTool: async (name, input) => {
      const entry = tools.find((candidate) => candidate.name === name);
      if (!entry) {
        return { content: [{ type: "text", text: "Unknown tool" }], isError: true };
      }
      return entry.handler(input);
    },
  };
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new OrchidClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OrchidClient());

export type { ClientOptions };
