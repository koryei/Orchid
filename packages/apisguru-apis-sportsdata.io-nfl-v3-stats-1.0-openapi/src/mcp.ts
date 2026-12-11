/**
 * Semantic MCP server for the SportsDataIO NFL v3 Stats API.
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 * The tools are generated from the shared route table ({@link ./routes}), so
 * the Zod schema of each tool is derived from its path template instead of
 * being typed out 76 times by hand.
 */
import { z } from "zod";
import { NflStatsClient, type JsonObject } from "./client";
import { FORMAT, ROUTES, pathParamNames } from "./routes";
import { assertSafeToolInput } from "./security";

/** Context handed to every MCP tool handler. */
export interface McpToolContext {
  readonly client: NflStatsClient;
}

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: NflStatsClient) => Promise<unknown>;
}

/** Bounded free-form string used for every path parameter. */
const text = (max: number): z.ZodString => z.string().min(1).max(max);

/**
 * Schema for one path parameter, chosen by the parameter name documented in
 * the OpenAPI spec. Unknown names fall back to a bounded non-empty string.
 */
const PARAM_SCHEMAS: Readonly<Record<string, z.ZodTypeAny>> = {
  format: z.enum(["JSON", "XML"]).default("JSON").describe("Desired response format. Valid entries are XML or JSON."),
  season: text(32).describe("Year of the season and season type, for example 2015REG or 2015POST."),
  week: text(8).describe("Week of the season: preseason 0 to 4, regular season 1 to 17, postseason 1 to 4."),
  team: text(8).describe("Abbreviation of the team, for example WAS."),
  hometeam: text(8).describe("Abbreviation of the home team, for example WAS."),
  position: z
    .enum(["ALL", "OFFENSE", "QB", "RB", "WR", "TE", "DEFENSE", "DL", "LB", "DB", "K"])
    .default("ALL")
    .describe("Player position to filter by."),
  column: z
    .enum(["FantasyPoints", "PassingYards", "RushingYards", "Receptions", "Sacks", "Interceptions", "Touchdowns"])
    .describe("Response member to sort results by."),
  playerstoinclude: z.enum(["all", "fantasy", "idp"]).default("all").describe("Subcategory of players to include."),
  minutes: text(8).describe("Only return statistics that changed in the last X minutes."),
  date: text(24).describe("A date in the documented format, for example 2014-SEP-21."),
  playerid: text(24).describe("Unique FantasyData player ID, for example 732."),
  scoreid: text(24).describe("The ScoreID of the game, for example 16247."),
  numberofplays: text(16).describe("The number of plays to progress in the live game simulation."),
  numberofgames: text(16).describe("How many games to return, for example all, 10 or 25."),
  teamid: text(16).describe("Unique ID of the team, for example 8."),
  type: z.enum(["current", "upcoming", "completed", "recent", "all"]).describe("The type of timeframes to return."),
};

const fallbackSchema = text(64).describe("Path parameter value.");

/** Human readable operation name derived from a camelCase operation ID. */
function humanize(operationId: string): string {
  return operationId.replace(/([a-z0-9])([A-Z])/g, "$1 $2");
}

/** Builds the strict Zod input schema of one operation from its path suffix. */
function schemaFor(suffix: string): z.ZodObject<z.ZodRawShape> {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const name of pathParamNames(FORMAT + suffix)) {
    shape[name] = PARAM_SCHEMAS[name] ?? fallbackSchema;
  }
  return z.object(shape).strict();
}

let sharedClient: NflStatsClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): NflStatsClient {
  if (sharedClient === null) {
    sharedClient = new NflStatsClient();
  }
  return sharedClient;
}

/**
 * Builds one MCP tool from one route.
 *
 * Raw input is bounded (depth, size, key count, prototype-polluting keys)
 * before Zod validates it, and the schema is strict so unknown keys are
 * rejected instead of silently merged into the parsed payload.
 */
function defineTool(operationId: string, suffix: string, method: string): McpTool {
  const schema = schemaFor(suffix);
  const names = pathParamNames(FORMAT + suffix);
  return {
    name: operationId,
    description: `${humanize(operationId)}: GET ${FORMAT + suffix} from the SportsDataIO NFL v3 Stats API.`,
    method: "GET",
    path: FORMAT + suffix,
    inputSchema: schema,
    handler: async (input: unknown, client?: NflStatsClient): Promise<unknown> => {
      assertSafeToolInput(input);
      const parsed = schema.parse(input) as Record<string, string | undefined>;
      const active = client ?? getSharedClient();
      const call = (active as unknown as Record<string, (...rest: unknown[]) => Promise<unknown>>)[method];
      if (call === undefined) {
        throw new Error(`Unknown MCP operation: ${operationId}`);
      }
      return call.apply(active, [...names.map((name) => parsed[name] as string), parsed.format, undefined]);
    },
  };
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = ROUTES.map(([operationId, suffix, method]) =>
  defineTool(operationId, suffix, method)
);

/** Returns the tool registered under `name`, if any. */
export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

/** Invokes a tool by name with raw input, validating it against its Zod schema. */
export async function callTool(name: string, input: JsonObject, client?: NflStatsClient): Promise<unknown> {
  const tool = findTool(name);
  if (tool === undefined) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(input, client);
}

/** Lists the tools in MCP `tools/list` shape. */
export function listTools(): Array<{ name: string; description: string; inputSchema: z.ZodTypeAny }> {
  return MCP_TOOLS.map((tool) => ({
    name: tool.name,
    description: tool.description,
    inputSchema: tool.inputSchema,
  }));
}
