import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClassesWrapper,
  type ClientOptions,
  type Competition,
  type CompetitionsWrapper,
  type EventCompetitorsWrapper,
  type EventsWrapper,
  type MarketGroupsWrapper,
  type MarketsWrapper,
  type SelectionsWrapper,
  type SportsWrapper,
  type TopBetsWrapper,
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

/** Semantic MCP server exposing every operation of the SportsData API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-whapi.com-sportsdata-2-swagger";
const SERVER_VERSION = "2.0.0";

const idPattern = /^[A-Za-z0-9_]+$/;
const listParam = z.array(z.string().min(1)).min(1).optional();

const common = {
  apiKey: z.string().min(1).optional().describe("Per-call API key overriding the client key"),
  isPublished: z.string().optional().describe("yes|no|all - filter by publication state"),
  fields: listParam.describe("Absolute field list to return"),
  include: listParam.describe("Fields to add to the default response"),
  exclude: listParam.describe("Fields to remove from the default response"),
  displayed: z.string().optional().describe("yes|no|all - filter by displayed flag"),
  channel: z.string().optional().describe("Single character channel filter, e.g. I"),
  status: z.string().optional().describe("A (active) or S (suspended)"),
  sort: z.string().optional().describe("Field to order by followed by direction, e.g. name,desc"),
  offset: z.number().int().min(0).optional().describe("Number of elements to skip"),
  limit: z.number().int().min(1).optional().describe("Maximum number of results"),
  culture: z.string().optional().describe("Response language code, e.g. de-DE"),
};

const marketFilters = {
  marketPublished: z.string().optional().describe("yes|no|all - market publication filter"),
  marketStatus: z.string().optional().describe("A (active) or S (suspended)"),
  marketDisplayed: z.string().optional().describe("yes|no|all - market displayed filter"),
  marketChannel: z.string().optional().describe("Single character market channel filter"),
  marketSort: z.string().optional().describe("Market sort code, e.g. MR"),
  marketEW: z.string().optional().describe("yes|no - each-way markets only"),
  selectionStatus: z.string().optional().describe("A (active) or S (suspended)"),
  selectionChannel: z.string().optional().describe("Single character selection channel filter"),
  selectionPublished: z.string().optional().describe("yes|no|all - selection publication filter"),
};

const eventFilters = {
  settled: z.boolean().optional().describe("Return only settled entities"),
  includeEmpty: z.boolean().optional().describe("Include events/markets without children"),
  headlineSummary: z.boolean().optional().describe("Return only headline markets"),
  includeAllDescendants: z.boolean().optional().describe("Include every descendant in the hierarchy"),
  isInPlay: z.boolean().optional().describe("Show only in-play events"),
  marketCount: z.number().int().min(1).max(3).optional().describe("Headline markets per side (1-3)"),
  date: z.string().optional().describe("Event date (yyyy-MM-dd)"),
  dateFrom: z.string().optional().describe("UTC datetime lower bound (yyyy-MM-ddTHH:mm:ss)"),
  dateTo: z.string().optional().describe("UTC datetime upper bound (yyyy-MM-ddTHH:mm:ss)"),
  eventSort: z.string().optional().describe("Event sort filter, e.g. MTCH"),
};

const classId = z.string().regex(idPattern).describe("Class id, e.g. OB_CL1");
const competitionId = z.string().regex(idPattern).describe("Competition id, e.g. OB_TY1733");
const eventId = z.string().regex(idPattern).describe("Event id, e.g. OB_EV2828");
const marketId = z.string().regex(idPattern).describe("Market id, e.g. OB_MA2559");
const sportId = z.string().regex(idPattern).describe("Sport id, e.g. OB_SP9");

const competitionsForClassSchema = z.object({ classId, ...common, ...marketFilters }).strict();
const eventsForClassSchema = z.object({ classId, ...common, ...eventFilters, ...marketFilters }).strict();
const competitionSchema = z.object({ competitionId, ...common }).strict();
const eventsForCompetitionSchema = z
  .object({
    competitionId,
    ...common,
    ...eventFilters,
    ...marketFilters,
    marketGroupId: z.string().optional().describe("Filter by market group id"),
  })
  .strict();
const marketGroupsForCompetitionSchema = z
  .object({ competitionId, ...common, name: z.string().optional().describe("Filter by market group name") })
  .strict();
const marketsByGroupIdSchema = z
  .object({
    competitionId,
    ...common,
    marketSort: z.string().min(1).describe("Market sort code, e.g. MR"),
    marketGroupId: z.string().min(1).describe("Market group id, e.g. OB_MG123"),
  })
  .strict();
const eventsSchema = z
  .object({
    ...common,
    ...eventFilters,
    ...marketFilters,
    ids: listParam.describe("Comma-separated list of selection ids"),
    marketIds: listParam.describe("Comma-separated list of market ids"),
  })
  .strict();
const eventSchema = z
  .object({
    eventId,
    ...common,
    ...eventFilters,
    ...marketFilters,
    marketIds: listParam.describe("Comma-separated list of market ids"),
  })
  .strict();
const eventCompetitorsSchema = z.object({ eventId, ...common }).strict();
const marketsSchema = z
  .object({
    eventId,
    ...common,
    ...marketFilters,
    includeAllDescendants: z.boolean().optional().describe("Include every descendant market"),
    includeEmpty: z.boolean().optional().describe("Include markets without selections"),
    ids: listParam.describe("Comma-separated list of market ids"),
  })
  .strict();
const selectionsSchema = z
  .object({
    eventId,
    marketId,
    ...common,
    ids: listParam.describe("Comma-separated list of selection ids"),
    selectionStatus: z.string().optional().describe("A (active) or S (suspended)"),
    selectionChannel: z.string().optional().describe("Single character selection channel filter"),
    selectionPublished: z.string().optional().describe("yes|no|all - selection publication filter"),
  })
  .strict();
const sportsSchema = z.object({ ...common }).strict();
const classesForSportSchema = z.object({ sportId, ...common, ...marketFilters }).strict();
const competitionsForSportSchema = z.object({ sportId, ...common, ...marketFilters }).strict();
const topBetsSchema = z
  .object({
    ...common,
    sportIds: listParam.describe("Comma-separated list of sport ids"),
    competitionIds: listParam.describe("Comma-separated list of competition ids"),
    topBetEventId: z.string().optional().describe("Event id to retrieve top bet information for"),
    sortName: z.string().optional().describe("Market sort code used to filter event results"),
    locale: z.string().optional().describe("Top bets settings locale, e.g. en-GB"),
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

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "get_competitions_for_class",
      description: "Retrieves a list of competitions for a given class id (GET /classes/{classId}/competitions/).",
      method: "GET",
      path: "/classes/{classId}/competitions/",
      operationId: "getCompetitionsForClass",
      inputSchema: competitionsForClassSchema,
      handler: (input) =>
        run(competitionsForClassSchema, input, async (parsed): Promise<CompetitionsWrapper> => {
          const { classId: id, ...query } = parsed;
          return client.getCompetitionsForClass(id, query);
        }),
    },
    {
      name: "get_events_for_class",
      description: "Retrieves a list of events for a given class id (GET /classes/{classId}/events/).",
      method: "GET",
      path: "/classes/{classId}/events/",
      operationId: "getEventsForClass",
      inputSchema: eventsForClassSchema,
      handler: (input) =>
        run(eventsForClassSchema, input, async (parsed): Promise<EventsWrapper> => {
          const { classId: id, ...query } = parsed;
          return client.getEventsForClass(id, query);
        }),
    },
    {
      name: "get_competition",
      description: "Retrieves a specific competition (GET /competitions/{competitionId}).",
      method: "GET",
      path: "/competitions/{competitionId}",
      operationId: "getCompetition",
      inputSchema: competitionSchema,
      handler: (input) =>
        run(competitionSchema, input, async (parsed): Promise<Competition> => {
          const { competitionId: id, ...query } = parsed;
          return client.getCompetition(id, query);
        }),
    },
    {
      name: "get_events_for_competition",
      description:
        "Retrieves a list of events for a given competition id (GET /competitions/{competitionId}/events/).",
      method: "GET",
      path: "/competitions/{competitionId}/events/",
      operationId: "getEventsForCompetition",
      inputSchema: eventsForCompetitionSchema,
      handler: (input) =>
        run(eventsForCompetitionSchema, input, async (parsed): Promise<EventsWrapper> => {
          const { competitionId: id, ...query } = parsed;
          return client.getEventsForCompetition(id, query);
        }),
    },
    {
      name: "get_market_groups_for_competition",
      description:
        "Retrieves a list of market groups for a given competition id (GET /competitions/{competitionId}/marketgroups/).",
      method: "GET",
      path: "/competitions/{competitionId}/marketgroups/",
      operationId: "getMarketGroupsForCompetition",
      inputSchema: marketGroupsForCompetitionSchema,
      handler: (input) =>
        run(marketGroupsForCompetitionSchema, input, async (parsed): Promise<MarketGroupsWrapper> => {
          const { competitionId: id, ...query } = parsed;
          return client.getMarketGroupsForCompetition(id, query);
        }),
    },
    {
      name: "get_markets_by_group_id",
      description:
        "Retrieves events/markets/selections whose markets match the sort and group id (GET /competitions/{competitionId}/marketsByGroupid).",
      method: "GET",
      path: "/competitions/{competitionId}/marketsByGroupid",
      operationId: "getMarketsByGroupId",
      inputSchema: marketsByGroupIdSchema,
      handler: (input) =>
        run(marketsByGroupIdSchema, input, async (parsed): Promise<MarketGroupsWrapper> => {
          const { competitionId: id, marketSort, marketGroupId, ...rest } = parsed;
          return client.getMarketsByGroupId(id, { ...rest, marketSort, marketGroupId });
        }),
    },
    {
      name: "get_events",
      description: "Retrieves a list of events for the provided IDs (GET /events/).",
      method: "GET",
      path: "/events/",
      operationId: "getEvents",
      inputSchema: eventsSchema,
      handler: (input) =>
        run(eventsSchema, input, async (query): Promise<EventsWrapper> => client.getEvents(query)),
    },
    {
      name: "get_event",
      description: "Retrieves a single event by ID (GET /events/{eventId}).",
      method: "GET",
      path: "/events/{eventId}",
      operationId: "getEvent",
      inputSchema: eventSchema,
      handler: (input) =>
        run(eventSchema, input, async (parsed): Promise<EventsWrapper> => {
          const { eventId: id, ...query } = parsed;
          return client.getEvent(id, query);
        }),
    },
    {
      name: "get_event_competitors",
      description: "Retrieves competitors for a single event by ID (GET /events/{eventId}/competitors).",
      method: "GET",
      path: "/events/{eventId}/competitors",
      operationId: "getEventCompetitors",
      inputSchema: eventCompetitorsSchema,
      handler: (input) =>
        run(eventCompetitorsSchema, input, async (parsed): Promise<EventCompetitorsWrapper> => {
          const { eventId: id, ...query } = parsed;
          return client.getEventCompetitors(id, query);
        }),
    },
    {
      name: "get_markets",
      description: "Retrieves one or more specific markets for an event (GET /events/{eventId}/markets/).",
      method: "GET",
      path: "/events/{eventId}/markets/",
      operationId: "getMarkets",
      inputSchema: marketsSchema,
      handler: (input) =>
        run(marketsSchema, input, async (parsed): Promise<MarketsWrapper> => {
          const { eventId: id, ...query } = parsed;
          return client.getMarkets(id, query);
        }),
    },
    {
      name: "get_selections",
      description:
        "Retrieves one or more selections for a market (GET /events/{eventId}/markets/{marketId}/selections/).",
      method: "GET",
      path: "/events/{eventId}/markets/{marketId}/selections/",
      operationId: "getSelections",
      inputSchema: selectionsSchema,
      handler: (input) =>
        run(selectionsSchema, input, async (parsed): Promise<SelectionsWrapper> => {
          const { eventId: event, marketId: market, ...query } = parsed;
          return client.getSelections(event, market, query);
        }),
    },
    {
      name: "get_sports",
      description: "Gets a list of all sports (GET /sports/).",
      method: "GET",
      path: "/sports/",
      operationId: "getSports",
      inputSchema: sportsSchema,
      handler: (input) =>
        run(sportsSchema, input, async (query): Promise<SportsWrapper> => client.getSports(query)),
    },
    {
      name: "get_classes_for_sport",
      description: "Retrieves a list of classes for a given sport id (GET /sports/{sportId}/classes/).",
      method: "GET",
      path: "/sports/{sportId}/classes/",
      operationId: "getClassesForSport",
      inputSchema: classesForSportSchema,
      handler: (input) =>
        run(classesForSportSchema, input, async (parsed): Promise<ClassesWrapper> => {
          const { sportId: id, ...query } = parsed;
          return client.getClassesForSport(id, query);
        }),
    },
    {
      name: "get_competitions_for_sport",
      description:
        "Retrieves a list of competitions for a given sport id (GET /sports/{sportId}/competitions/).",
      method: "GET",
      path: "/sports/{sportId}/competitions/",
      operationId: "getCompetitionsForSport",
      inputSchema: competitionsForSportSchema,
      handler: (input) =>
        run(competitionsForSportSchema, input, async (parsed): Promise<CompetitionsWrapper> => {
          const { sportId: id, ...query } = parsed;
          return client.getCompetitionsForSport(id, query);
        }),
    },
    {
      name: "get_top_bets",
      description: "Retrieves a weighted list of selections (GET /topbets/).",
      method: "GET",
      path: "/topbets/",
      operationId: "getTopBets",
      inputSchema: topBetsSchema,
      handler: (input) =>
        run(topBetsSchema, input, async (query): Promise<TopBetsWrapper> => client.getTopBets(query)),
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

export type { ClientOptions };
