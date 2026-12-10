import { z } from "zod";
import { ApiError, OrchidClient, OPERATIONS, type JsonValue, type Resource } from "./client";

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

/** Semantic MCP server exposing every operation of the Soccer v3 Stats API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-sportsdata.io-soccer-v3-stats-1.0-openapi";
const SERVER_VERSION = "1.0.0";

const formatSchema = z
  .enum(["json", "xml"])
  .optional()
  .describe("Desired response format: json (default) or xml");

const dateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Expected a YYYY-MM-DD date")
  .describe("Date of the game(s), e.g. 2017-02-27");

const minutesSchema = z
  .string()
  .regex(/^(\d+|all)$/, "Expected a number of minutes or 'all'")
  .describe("Only return statistics changed in the last X minutes: 1, 2 ... or all");

const gameIdSchema = z.string().min(1).describe("Soccer GameID, e.g. 702");
const competitionSchema = z.string().min(1).describe("Competition id or key, e.g. EPL, 1, MLS, 8");
const teamIdSchema = z.string().min(1).describe("FantasyData Team ID, e.g. 516");
const playerIdSchema = z.string().min(1).describe("FantasyData Player ID, e.g. 90026231");
const roundIdSchema = z.string().min(1).describe("FantasyData Round ID, e.g. 1");
const seasonIdSchema = z.string().min(1).describe("FantasyData Season ID, e.g. 1");
const daysSchema = z
  .string()
  .regex(/^\d+$/, "Expected a whole number of days")
  .describe("Only return memberships updated in the past N days (1-30)");
const competitionIdSchema = z.string().min(1).describe("Competition id, e.g. 3");

const formatOnlySchema = z.object({ format: formatSchema }).strict();

const boxScoreSchema = z.object({ format: formatSchema, gameid: gameIdSchema }).strict();

const dateOnlySchema = z.object({ format: formatSchema, date: dateSchema }).strict();

const competitionSchemaOnly = z.object({ format: formatSchema, competition: competitionSchema }).strict();

const boxScoresByCompetitionSchema = z
  .object({ format: formatSchema, competition: competitionSchema, date: dateSchema })
  .strict();

const boxScoresDeltaSchema = z
  .object({ format: formatSchema, date: dateSchema, minutes: minutesSchema })
  .strict();

const boxScoresDeltaByCompetitionSchema = z
  .object({
    format: formatSchema,
    competition: competitionSchema,
    date: dateSchema,
    minutes: minutesSchema,
  })
  .strict();

const teamSchemaOnly = z.object({ format: formatSchema, teamid: teamIdSchema }).strict();
const playerSchemaOnly = z.object({ format: formatSchema, playerid: playerIdSchema }).strict();
const roundSchemaOnly = z.object({ format: formatSchema, roundid: roundIdSchema }).strict();
const seasonSchemaOnly = z.object({ format: formatSchema, seasonid: seasonIdSchema }).strict();
const daysSchemaOnly = z.object({ format: formatSchema, days: daysSchema }).strict();
const competitionIdSchemaOnly = z
  .object({ format: formatSchema, competitionId: competitionIdSchema })
  .strict();
const datePlayerSchema = z
  .object({ format: formatSchema, date: dateSchema, playerid: playerIdSchema })
  .strict();
const roundPlayerSchema = z
  .object({ format: formatSchema, roundid: roundIdSchema, playerid: playerIdSchema })
  .strict();
const roundTeamSchema = z
  .object({ format: formatSchema, roundid: roundIdSchema, team: teamIdSchema })
  .strict();

/** Strict input schema for every operation, keyed by `operationId`. */
const SCHEMAS: Readonly<Record<string, z.ZodTypeAny>> = {
  MembershipsActive: formatOnlySchema,
  AreasCountries: formatOnlySchema,
  BoxScore: boxScoreSchema,
  BoxScoresByDate: dateOnlySchema,
  BoxScoresByDateByCompetition: boxScoresByCompetitionSchema,
  BoxScoresByDateDelta: boxScoresDeltaSchema,
  BoxScoresDeltaByDateByCompetition: boxScoresDeltaByCompetitionSchema,
  CompetitionFixturesLeagueDetails: competitionSchemaOnly,
  CompetitionHierarchyLeagueHierarchy: formatOnlySchema,
  CompetitionsLeagues: formatOnlySchema,
  DfsSlatesByDate: dateOnlySchema,
  GamesByDate: dateOnlySchema,
  MembershipsHistorical: formatOnlySchema,
  MembershipsByCompetitionHistorical: competitionSchemaOnly,
  MembershipsByTeamHistorical: teamSchemaOnly,
  MembershipsByCompetitionActive: competitionSchemaOnly,
  MembershipsByTeamActive: teamSchemaOnly,
  Player: playerSchemaOnly,
  PlayerGameStatsByDate: dateOnlySchema,
  PlayerGameStatsByPlayer: datePlayerSchema,
  PlayerSeasonStats: roundSchemaOnly,
  PlayerSeasonStatsByPlayer: roundPlayerSchema,
  PlayerSeasonStatsByTeam: roundTeamSchema,
  Players: formatOnlySchema,
  PlayersByTeam: teamSchemaOnly,
  MembershipsRecentlyChanged: daysSchemaOnly,
  Schedule: roundSchemaOnly,
  SeasonTeams: seasonSchemaOnly,
  Standings: roundSchemaOnly,
  TeamGameStatsByDate: dateOnlySchema,
  TeamSeasonStats: roundSchemaOnly,
  Teams: formatOnlySchema,
  UpcomingDfsSlatesByCompetition: competitionIdSchemaOnly,
  UpcomingScheduleByPlayer: playerSchemaOnly,
  Venues: formatOnlySchema,
};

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

function pathValues(input: Record<string, unknown>): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [key, value] of Object.entries(input)) {
    if (key === "format") continue;
    if (typeof value === "string") out[key] = value;
  }
  return out;
}

function toolName(operationId: string): string {
  return operationId
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .replace(/([A-Z]+)([A-Z][a-z])/g, "$1_$2")
    .toLowerCase();
}

function buildTool(client: OrchidClient, operationId: string): McpTool {
  const operation = OPERATIONS.find((entry) => entry.operationId === operationId);
  if (!operation) {
    throw new Error(`Unknown operation: ${operationId}`);
  }
  const schema = SCHEMAS[operationId] ?? formatOnlySchema;
  return {
    name: toolName(operationId),
    description: `${operation.summary} (${operationId}) - ${operation.method} ${operation.path}`,
    method: operation.method,
    path: operation.path,
    operationId,
    inputSchema: schema,
    handler: async (input) => {
      const parsed = schema.safeParse(input ?? {});
      if (!parsed.success) {
        return errorResult(parsed.error);
      }
      const values = parsed.data as Record<string, unknown>;
      const format = typeof values.format === "string" ? values.format : "json";
      try {
        const data = await client.callPath<Resource | Resource[] | JsonValue>(
          operation.path,
          { format, ...pathValues(values) },
          {},
          {}
        );
        return textResult(data);
      } catch (error) {
        return errorResult(error);
      }
    },
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return OPERATIONS.map((operation) => buildTool(client, operation.operationId));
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

export type { JsonValue, Resource };
