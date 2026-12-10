import { z } from "zod";
import {
  NeoWsClient,
  type BrowseParams,
  type ClientOptions,
  type FeedParams,
  type FeedTodayParams,
  type NearEarthObject,
  type NearEarthObjectList,
  type SentryImpactRiskObject,
  type SentryObjectPagingDto,
  type SentryParams,
  type Statistics,
} from "./client.js";

const DATE = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "must be formatted yyyy-MM-dd")
  .describe("Date formatted yyyy-MM-dd, for example 2015-04-28.");

const PAGING_PAGE = z.number().int().min(0).optional().describe("Zero-based page index. Defaults to 0.");

const PAGING_SIZE = z.number().int().min(1).max(100).optional().describe("Number of records per page.");

const ASTEROID_ID = z
  .string()
  .min(1)
  .describe("ID of the Near Earth Object: SPK_ID, asteroid designation or Sentry ID.");

export const RetrieveFeedInput = z
  .object({
    startDate: DATE.optional().describe("Start of the date range search."),
    endDate: DATE.optional().describe("End of the date range search. Defaults to 7 days after startDate."),
    detailed: z.boolean().optional().describe("Return the detailed Near Earth Object payload."),
  })
  .strict();

export const RetrieveFeedTodayInput = z
  .object({
    detailed: z.boolean().optional().describe("Return the detailed Near Earth Object payload."),
  })
  .strict();

export const BrowseInput = z
  .object({
    page: PAGING_PAGE,
    size: PAGING_SIZE.describe("Number of Near Earth Objects per page. Defaults to 20."),
  })
  .strict();

export const RetrieveSentryRiskDataInput = z
  .object({
    isActive: z
      .boolean()
      .optional()
      .describe("Show the current Sentry object list (true) or removed Sentry objects (false)."),
    page: PAGING_PAGE,
    size: PAGING_SIZE.describe("Number of Sentry objects per page. Defaults to 50."),
  })
  .strict();

export const RetrieveSentryRiskDataByIdInput = z
  .object({
    asteroidId: ASTEROID_ID,
  })
  .strict();

export const RetrieveByIdInput = z
  .object({
    asteroidId: ASTEROID_ID.describe("ID of the Near Earth Object, for example 3729835."),
  })
  .strict();

export const RetrieveStatsInput = z.object({}).strict();

export type RetrieveFeedInput = z.infer<typeof RetrieveFeedInput>;
export type RetrieveFeedTodayInput = z.infer<typeof RetrieveFeedTodayInput>;
export type BrowseInput = z.infer<typeof BrowseInput>;
export type RetrieveSentryRiskDataInput = z.infer<typeof RetrieveSentryRiskDataInput>;
export type RetrieveSentryRiskDataByIdInput = z.infer<typeof RetrieveSentryRiskDataByIdInput>;
export type RetrieveByIdInput = z.infer<typeof RetrieveByIdInput>;
export type RetrieveStatsInput = z.infer<typeof RetrieveStatsInput>;

export interface McpTool<TInput, TOutput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<TOutput>;
}

/** Type-erased view of a tool, as exposed through the MCP tool registry. */
export interface McpToolEntry {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown) => Promise<unknown>;
}

export function eraseTool<TInput, TOutput>(spec: McpTool<TInput, TOutput>): McpToolEntry {
  return {
    name: spec.name,
    description: spec.description,
    method: spec.method,
    path: spec.path,
    operationId: spec.operationId,
    inputSchema: spec.inputSchema,
    handler: async (input: unknown): Promise<unknown> => spec.handler(spec.inputSchema.parse(input)),
  };
}

export function createRetrieveFeedTool(options: ClientOptions = {}): McpTool<RetrieveFeedInput, NearEarthObjectList> {
  return {
    name: "retrieve_neo_feed",
    description:
      "List Near Earth Objects observed within a date range (max span 7 days), optionally with detailed orbital data.",
    method: "GET",
    path: "/rest/v1/feed",
    operationId: "retrieveNearEarthObjectFeed",
    inputSchema: RetrieveFeedInput,
    handler: async (input: RetrieveFeedInput): Promise<NearEarthObjectList> => {
      const parsed = RetrieveFeedInput.parse(input);
      const params: FeedParams = {
        startDate: parsed.startDate,
        endDate: parsed.endDate,
        detailed: parsed.detailed,
      };
      return new NeoWsClient(options).retrieveFeed(params);
    },
  };
}

export function createRetrieveFeedTodayTool(
  options: ClientOptions = {}
): McpTool<RetrieveFeedTodayInput, NearEarthObjectList> {
  return {
    name: "retrieve_neo_feed_today",
    description: "List the Near Earth Objects observed today.",
    method: "GET",
    path: "/rest/v1/feed/today",
    operationId: "retrieveNEOFeedToday",
    inputSchema: RetrieveFeedTodayInput,
    handler: async (input: RetrieveFeedTodayInput): Promise<NearEarthObjectList> => {
      const parsed = RetrieveFeedTodayInput.parse(input);
      const params: FeedTodayParams = { detailed: parsed.detailed };
      return new NeoWsClient(options).retrieveFeedToday(params);
    },
  };
}

export function createBrowseTool(options: ClientOptions = {}): McpTool<BrowseInput, NearEarthObjectList> {
  return {
    name: "browse_near_earth_objects",
    description: "Browse the Near Earth Objects service with pagination.",
    method: "GET",
    path: "/rest/v1/neo/browse",
    operationId: "browseNearEarthObjects",
    inputSchema: BrowseInput,
    handler: async (input: BrowseInput): Promise<NearEarthObjectList> => {
      const parsed = BrowseInput.parse(input);
      const params: BrowseParams = { page: parsed.page, size: parsed.size };
      return new NeoWsClient(options).browse(params);
    },
  };
}

export function createRetrieveSentryRiskDataTool(
  options: ClientOptions = {}
): McpTool<RetrieveSentryRiskDataInput, SentryObjectPagingDto> {
  return {
    name: "retrieve_sentry_risk_data",
    description: "Retrieve Near Earth Objects listed in the NASA Sentry impact-risk data set.",
    method: "GET",
    path: "/rest/v1/neo/sentry",
    operationId: "retrieveSentryRiskData",
    inputSchema: RetrieveSentryRiskDataInput,
    handler: async (input: RetrieveSentryRiskDataInput): Promise<SentryObjectPagingDto> => {
      const parsed = RetrieveSentryRiskDataInput.parse(input);
      const params: SentryParams = { isActive: parsed.isActive, page: parsed.page, size: parsed.size };
      return new NeoWsClient(options).retrieveSentryRiskData(params);
    },
  };
}

export function createRetrieveSentryRiskDataByIdTool(
  options: ClientOptions = {}
): McpTool<RetrieveSentryRiskDataByIdInput, SentryImpactRiskObject> {
  return {
    name: "retrieve_sentry_risk_data_by_id",
    description: "Retrieve a single Sentry impact-risk Near Earth Object by SPK_ID, designation or Sentry ID.",
    method: "GET",
    path: "/rest/v1/neo/sentry/{asteroid_id}",
    operationId: "retrieveSentryRiskDataById",
    inputSchema: RetrieveSentryRiskDataByIdInput,
    handler: async (input: RetrieveSentryRiskDataByIdInput): Promise<SentryImpactRiskObject> => {
      const parsed = RetrieveSentryRiskDataByIdInput.parse(input);
      return new NeoWsClient(options).retrieveSentryRiskDataById(parsed.asteroidId);
    },
  };
}

export function createRetrieveByIdTool(options: ClientOptions = {}): McpTool<RetrieveByIdInput, NearEarthObject> {
  return {
    name: "retrieve_near_earth_object_by_id",
    description: "Retrieve a Near Earth Object with a given id, including close approach and orbital data.",
    method: "GET",
    path: "/rest/v1/neo/{asteroid_id}",
    operationId: "retrieveNearEarthObjectById",
    inputSchema: RetrieveByIdInput,
    handler: async (input: RetrieveByIdInput): Promise<NearEarthObject> => {
      const parsed = RetrieveByIdInput.parse(input);
      return new NeoWsClient(options).retrieveById(parsed.asteroidId);
    },
  };
}

export function createRetrieveStatsTool(options: ClientOptions = {}): McpTool<RetrieveStatsInput, Statistics> {
  return {
    name: "retrieve_neo_statistics",
    description: "Get the Near Earth Object data set totals: object count, close approach count and last update.",
    method: "GET",
    path: "/rest/v1/stats",
    operationId: "retrieveCurrentNeoStatistics",
    inputSchema: RetrieveStatsInput,
    handler: async (input: RetrieveStatsInput): Promise<Statistics> => {
      RetrieveStatsInput.parse(input);
      return new NeoWsClient(options).retrieveStats();
    },
  };
}

export function createMcpTools(options: ClientOptions = {}): readonly McpToolEntry[] {
  return [
    eraseTool(createRetrieveFeedTool(options)),
    eraseTool(createRetrieveFeedTodayTool(options)),
    eraseTool(createBrowseTool(options)),
    eraseTool(createRetrieveSentryRiskDataTool(options)),
    eraseTool(createRetrieveSentryRiskDataByIdTool(options)),
    eraseTool(createRetrieveByIdTool(options)),
    eraseTool(createRetrieveStatsTool(options)),
  ];
}

export const MCP_TOOLS: readonly McpToolEntry[] = createMcpTools();

export function findTool(name: string): McpToolEntry | undefined {
  return MCP_TOOLS.find((entry) => entry.name === name);
}
