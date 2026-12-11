import { z } from "zod";
import { ApiError, TBAClient, type ClientOptions, type PathValue } from "./client";
import {
  MAX_ETAG_LENGTH,
  MAX_INPUT_DEPTH,
  MAX_KEY_LENGTH,
  hasControlChars,
  isTbaKey,
  isWithinDepth,
} from "./guards";
import { assertSafeJson } from "./security";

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

/** Semantic MCP server exposing every operation of The Blue Alliance API v3. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-thebluealliance.com-3.8.2-openapi";
const SERVER_VERSION = "3.8.2";

/** Operation id, path template and human description for every OpenAPI operation. */
const OPERATIONS: readonly (readonly [string, string, string])[] = [
  ["getDistrictEvents", "/district/{district_key}/events", "Gets a list of events in the given district."],
  ["getDistrictEventsKeys", "/district/{district_key}/events/keys", "Gets a list of event keys for events in the given district."],
  ["getDistrictEventsSimple", "/district/{district_key}/events/simple", "Gets a short-form list of events in the given district."],
  ["getDistrictRankings", "/district/{district_key}/rankings", "Gets a list of team district rankings for the given district."],
  ["getDistrictTeams", "/district/{district_key}/teams", "Gets a list of Team objects that competed in events in the given district."],
  ["getDistrictTeamsKeys", "/district/{district_key}/teams/keys", "Gets a list of team keys that competed in events in the given district."],
  ["getDistrictTeamsSimple", "/district/{district_key}/teams/simple", "Gets a short-form list of Team objects that competed in events in the given district."],
  ["getDistrictsByYear", "/districts/{year}", "Gets a list of districts and their corresponding district key, for the given year."],
  ["getEvent", "/event/{event_key}", "Gets an Event."],
  ["getEventAlliances", "/event/{event_key}/alliances", "Gets a list of Elimination Alliances for the given Event."],
  ["getEventAwards", "/event/{event_key}/awards", "Gets a list of awards from the given event."],
  ["getEventDistrictPoints", "/event/{event_key}/district_points", "Gets a list of team rankings for the Event."],
  ["getEventInsights", "/event/{event_key}/insights", "Gets a set of Event-specific insights for the given Event."],
  ["getEventMatches", "/event/{event_key}/matches", "Gets a list of matches for the given event."],
  ["getEventMatchesKeys", "/event/{event_key}/matches/keys", "Gets a list of match keys for the given event."],
  ["getEventMatchesSimple", "/event/{event_key}/matches/simple", "Gets a short-form list of matches for the given event."],
  ["getEventMatchTimeseries", "/event/{event_key}/matches/timeseries", "Gets an array of Match Keys for the given event key that have timeseries data."],
  ["getEventOPRs", "/event/{event_key}/oprs", "Gets a set of Event OPRs (including OPR, DPR, and CCWM) for the given Event."],
  ["getEventPredictions", "/event/{event_key}/predictions", "Gets information on TBA-generated predictions for the given Event."],
  ["getEventRankings", "/event/{event_key}/rankings", "Gets a list of team rankings for the Event."],
  ["getEventSimple", "/event/{event_key}/simple", "Gets a short-form Event."],
  ["getEventTeams", "/event/{event_key}/teams", "Gets a list of Team objects that competed in the given event."],
  ["getEventTeamsKeys", "/event/{event_key}/teams/keys", "Gets a list of Team keys that competed in the given event."],
  ["getEventTeamsSimple", "/event/{event_key}/teams/simple", "Gets a short-form list of Team objects that competed in the given event."],
  ["getEventTeamsStatuses", "/event/{event_key}/teams/statuses", "Gets a key-value list of the event statuses for teams competing at the given event."],
  ["getEventsByYear", "/events/{year}", "Gets a list of events in the given year."],
  ["getEventsByYearKeys", "/events/{year}/keys", "Gets a list of event keys in the given year."],
  ["getEventsByYearSimple", "/events/{year}/simple", "Gets a short-form list of events in the given year."],
  ["getMatch", "/match/{match_key}", "Gets a Match object for the given match key."],
  ["getMatchSimple", "/match/{match_key}/simple", "Gets a short-form Match object for the given match key."],
  ["getMatchTimeseries", "/match/{match_key}/timeseries", "Gets an array of game-specific Match Timeseries objects for the given match key."],
  ["getMatchZebra", "/match/{match_key}/zebra_motionworks", "Gets Zebra MotionWorks data for a Match for the given match key."],
  ["getStatus", "/status", "Returns API status, and TBA status information."],
  ["getTeam", "/team/{team_key}", "Gets a Team object for the team referenced by the given key."],
  ["getTeamAwards", "/team/{team_key}/awards", "Gets a list of awards the given team has won."],
  ["getTeamAwardsByYear", "/team/{team_key}/awards/{year}", "Gets a list of awards the given team has won in a given year."],
  ["getTeamDistricts", "/team/{team_key}/districts", "Gets an array of districts representing each year the team was in a district."],
  ["getTeamEventAwards", "/team/{team_key}/event/{event_key}/awards", "Gets a list of awards the given team won at the given event."],
  ["getTeamEventMatches", "/team/{team_key}/event/{event_key}/matches", "Gets a list of matches for the given team and event."],
  ["getTeamEventMatchesKeys", "/team/{team_key}/event/{event_key}/matches/keys", "Gets a list of match keys for matches for the given team and event."],
  ["getTeamEventMatchesSimple", "/team/{team_key}/event/{event_key}/matches/simple", "Gets a short-form list of matches for the given team and event."],
  ["getTeamEventStatus", "/team/{team_key}/event/{event_key}/status", "Gets the competition rank and status of the team at the given event."],
  ["getTeamEvents", "/team/{team_key}/events", "Gets a list of all events this team has competed at."],
  ["getTeamEventsKeys", "/team/{team_key}/events/keys", "Gets a list of the event keys for all events this team has competed at."],
  ["getTeamEventsSimple", "/team/{team_key}/events/simple", "Gets a short-form list of all events this team has competed at."],
  ["getTeamEventsByYear", "/team/{team_key}/events/{year}", "Gets a list of events this team has competed at in the given year."],
  ["getTeamEventsByYearKeys", "/team/{team_key}/events/{year}/keys", "Gets a list of the event keys for events this team has competed at in the given year."],
  ["getTeamEventsByYearSimple", "/team/{team_key}/events/{year}/simple", "Gets a short-form list of events this team has competed at in the given year."],
  ["getTeamEventsStatusesByYear", "/team/{team_key}/events/{year}/statuses", "Gets a key-value list of the event statuses for events this team has competed at in the given year."],
  ["getTeamMatchesByYear", "/team/{team_key}/matches/{year}", "Gets a list of matches for the given team and year."],
  ["getTeamMatchesByYearKeys", "/team/{team_key}/matches/{year}/keys", "Gets a list of match keys for matches for the given team and year."],
  ["getTeamMatchesByYearSimple", "/team/{team_key}/matches/{year}/simple", "Gets a short-form list of matches for the given team and year."],
  ["getTeamMediaByTag", "/team/{team_key}/media/tag/{media_tag}", "Gets a list of Media (videos/pictures) for the given team and tag."],
  ["getTeamMediaByTagYear", "/team/{team_key}/media/tag/{media_tag}/{year}", "Gets a list of Media (videos/pictures) for the given team, tag and year."],
  ["getTeamMediaByYear", "/team/{team_key}/media/{year}", "Gets a list of Media (videos/pictures) for the given team and year."],
  ["getTeamRobots", "/team/{team_key}/robots", "Gets a list of year and robot name pairs for each year that a robot name was provided."],
  ["getTeamSimple", "/team/{team_key}/simple", "Gets a Team_Simple object for the team referenced by the given key."],
  ["getTeamSocialMedia", "/team/{team_key}/social_media", "Gets a list of Media (social media) for the given team."],
  ["getTeamYearsParticipated", "/team/{team_key}/years_participated", "Gets a list of years in which the team participated in at least one competition."],
  ["getTeams", "/teams/{page_num}", "Gets a list of Team objects, paginated in groups of 500."],
  ["getTeamsKeys", "/teams/{page_num}/keys", "Gets a list of Team keys, paginated in groups of 500."],
  ["getTeamsSimple", "/teams/{page_num}/simple", "Gets a list of short form Team_Simple objects, paginated in groups of 500."],
  ["getTeamsByYear", "/teams/{year}/{page_num}", "Gets a list of Team objects that competed in the given year, paginated in groups of 500."],
  ["getTeamsByYearKeys", "/teams/{year}/{page_num}/keys", "Gets a list of Team Keys that competed in the given year, paginated in groups of 500."],
  ["getTeamsByYearSimple", "/teams/{year}/{page_num}/simple", "Gets a list of short form Team_Simple objects that competed in the given year, paginated in groups of 500."],
];

function pathParamNames(path: string): string[] {
  const names: string[] = [];
  for (const match of path.matchAll(/\{([^}]+)\}/g)) {
    const name = match[1];
    if (name) {
      names.push(name);
    }
  }
  return names;
}

function paramSchema(name: string): z.ZodTypeAny {
  if (name === "year") {
    return z.number().int().min(1992).max(2100).describe("Competition Year (or Season). Must be 4 digits.");
  }
  if (name === "page_num") {
    return z.number().int().min(0).max(10_000).describe("Page number of results to return, zero-indexed.");
  }
  return z
    .string()
    .max(MAX_KEY_LENGTH)
    .refine(isTbaKey, `${name} must be a TBA key such as frc254 or 2016nytr`)
    .describe(`TBA ${name.replace(/_/g, " ")}`);
}

function inputSchemaFor(path: string): z.ZodObject<Record<string, z.ZodTypeAny>> {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const name of pathParamNames(path)) {
    shape[name] = paramSchema(name);
  }
  shape["ifNoneMatch"] = z
    .string()
    .min(1)
    .max(MAX_ETAG_LENGTH)
    .refine((value) => !hasControlChars(value), "ifNoneMatch must not contain control characters")
    .optional()
    .describe("Value of the ETag header in the most recently cached response by the client.");
  return z.object(shape).strict();
}

function toSnakeCase(value: string): string {
  return value
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .replace(/([A-Z])([A-Z][a-z])/g, "$1_$2")
    .toLowerCase();
}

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

/** Build one MCP tool bound to a single OpenAPI operation. */
function buildTool(
  client: TBAClient,
  operationId: string,
  path: string,
  description: string
): McpTool {
  const schema = inputSchemaFor(path);
  const names = pathParamNames(path);
  return {
    name: toSnakeCase(operationId),
    description,
    method: "GET",
    path,
    operationId,
    inputSchema: schema,
    handler: async (input: unknown): Promise<McpToolResult> => {
      if (!isWithinDepth(input, MAX_INPUT_DEPTH)) {
        return errorResult(new Error("Input nesting too deep"));
      }
      const parsed = schema.safeParse(input);
      if (!parsed.success) {
        return errorResult(new Error(parsed.error.issues.map((issue) => issue.message).join("; ")));
      }
      const data = parsed.data as Record<string, unknown>;
      const pathParams: Record<string, PathValue> = {};
      for (const name of names) {
        const value = data[name];
        if (typeof value === "string" || typeof value === "number") {
          pathParams[name] = value;
        }
      }
      const etag = data["ifNoneMatch"];
      try {
        assertSafeJson(pathParams);
        const result = await client.call(operationId, pathParams, {
          ifNoneMatch: typeof etag === "string" ? etag : undefined,
        });
        return textResult(result);
      } catch (error) {
        return errorResult(error);
      }
    },
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: TBAClient): readonly McpTool[] {
  return OPERATIONS.map(([operationId, path, description]) =>
    buildTool(client, operationId, path, description)
  );
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: TBAClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new TBAClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new TBAClient());

export type { ClientOptions };
