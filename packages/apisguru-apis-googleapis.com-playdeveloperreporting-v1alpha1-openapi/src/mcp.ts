import { z } from "zod";
import {
  PlayDeveloperReportingClient,
  type App,
  type Anomaly,
  type ClientOptions,
  type ErrorIssue,
  type ErrorReport,
  type ListAnomaliesResponse,
  type MetricSet,
  type QueryMetricSetRequest,
  type QueryMetricSetResponse,
  type ReleaseFilterOptions,
  type SearchAccessibleAppsResponse,
  type SearchErrorIssuesResponse,
  type SearchErrorReportsResponse,
} from "./client.js";

const googleTypeDateTimeSchema = z
  .object({
    day: z.number().int().min(0).max(31).optional().describe("Day of month, 0 when the date has no day."),
    hours: z.number().int().min(0).max(24).optional().describe("Hours of day in 24 hour format."),
    minutes: z.number().int().min(0).max(59).optional().describe("Minutes of hour of day."),
    month: z.number().int().min(0).max(12).optional().describe("Month of year, 0 when the date has no month."),
    nanos: z.number().int().min(0).max(999_999_999).optional().describe("Fractions of seconds in nanoseconds."),
    seconds: z.number().int().min(0).max(60).optional().describe("Seconds of minutes of the time."),
    timeZone: z
      .object({
        id: z.string().min(1).optional().describe('IANA Time Zone Database time zone, e.g. "America/New_York".'),
        version: z.string().min(1).optional().describe('IANA Time Zone Database version number, e.g. "2019a".'),
      })
      .strict()
      .optional()
      .describe("Time zone of the civil time."),
    utcOffset: z.string().min(1).optional().describe("UTC offset expressed as a google-duration string."),
    year: z.number().int().min(0).max(9999).optional().describe("Year of date, 0 when the date has no year."),
  })
  .strict();

const timelineSpecSchema = z
  .object({
    aggregationPeriod: z.enum(["AGGREGATION_PERIOD_UNSPECIFIED", "HOURLY", "DAILY", "FULL_RANGE"]).optional(),
    endTime: googleTypeDateTimeSchema.optional(),
    startTime: googleTypeDateTimeSchema.optional(),
  })
  .strict();

const queryMetricSetBodySchema = z
  .object({
    dimensions: z.array(z.string()).optional().describe("Dimensions to slice the metrics by."),
    filter: z.string().optional().describe("AIP-160 filtering expression over the breakdown dimensions."),
    metrics: z.array(z.string()).optional().describe("Metrics to aggregate."),
    pageSize: z.number().int().min(0).optional().describe("Maximum number of rows to return."),
    pageToken: z.string().optional().describe("Continuation token from a previous call."),
    timelineSpec: timelineSpecSchema.optional(),
    userCohort: z.enum(["USER_COHORT_UNSPECIFIED", "OS_PUBLIC", "OS_BETA", "APP_TESTERS"]).optional(),
  })
  .strict();

const commonQueryShape = {
  accessToken: z.string().min(1).optional().describe("OAuth access token sent as a query parameter."),
  alt: z.enum(["json", "media", "proto"]).optional().describe("Data format for the response."),
  callback: z.string().min(1).optional().describe("JSONP callback name."),
  fields: z.string().min(1).optional().describe("Selector specifying which fields to include in a partial response."),
  key: z.string().min(1).optional().describe("API key identifying the project."),
  oauthToken: z.string().min(1).optional().describe("OAuth 2.0 token for the current user."),
  prettyPrint: z.boolean().optional().describe("Returns the response with indentations and line breaks."),
  quotaUser: z.string().min(1).optional().describe("Arbitrary string identifying the caller for quota purposes."),
  uploadProtocol: z.string().min(1).optional().describe("Upload protocol for media requests."),
  uploadType: z.string().min(1).optional().describe("Legacy upload protocol for media requests."),
  xgafv: z.enum(["1", "2"]).optional().describe("V1 error format selector."),
} as const;

const intervalSchema = z
  .object({
    startTime: googleTypeDateTimeSchema.optional(),
    endTime: googleTypeDateTimeSchema.optional(),
  })
  .strict()
  .optional()
  .describe("Time interval of the requested data, half open [startTime, endTime).");

const resourceNameSchema = z
  .string()
  .min(1)
  .describe('Resource name, for example "apps/com.example.app/stuckBackgroundWakelockRateMetricSet".');
const parentSchema = z.string().min(1).describe('Parent app resource, for example "apps/com.example.app".');

export const SearchAppsInput = z
  .object({
    ...commonQueryShape,
    pageSize: z.number().int().min(0).optional().describe("Maximum number of apps to return."),
    pageToken: z.string().optional().describe("Page token from a previous SearchAccessibleApps call."),
  })
  .strict();

export const GetMetricSetInput = z.object({ ...commonQueryShape, name: resourceNameSchema }).strict();

export const FetchReleaseFilterOptionsInput = z.object({ ...commonQueryShape, name: resourceNameSchema }).strict();

export const QueryMetricSetInput = z
  .object({
    ...commonQueryShape,
    name: resourceNameSchema,
    body: queryMetricSetBodySchema.optional().describe("Query request body."),
  })
  .strict();

export const ListAnomaliesInput = z
  .object({
    ...commonQueryShape,
    parent: parentSchema,
    filter: z.string().optional().describe("Filtering criteria for anomalies, e.g. activeBetween(start, end)."),
    pageSize: z.number().int().min(0).optional().describe("Maximum size of the returned data."),
    pageToken: z.string().optional().describe("Page token from a previous call."),
  })
  .strict();

export const SearchErrorIssuesInput = z
  .object({
    ...commonQueryShape,
    parent: parentSchema,
    filter: z.string().optional().describe("Selection predicate over apiLevel, versionCode, deviceModel and friends."),
    interval: intervalSchema,
    orderBy: z.string().optional().describe("Field and operation used to order results, e.g. errorReportCount desc."),
    pageSize: z.number().int().min(0).optional().describe("Maximum number of error issues to return."),
    pageToken: z.string().optional().describe("Page token from a previous call."),
  })
  .strict();

export const SearchErrorReportsInput = z
  .object({
    ...commonQueryShape,
    parent: parentSchema,
    filter: z.string().optional().describe("Selection predicate over apiLevel, versionCode, errorIssueId and friends."),
    interval: intervalSchema,
    pageSize: z.number().int().min(0).optional().describe("Maximum number of reports to return."),
    pageToken: z.string().optional().describe("Page token from a previous SearchErrorReports call."),
  })
  .strict();

export type SearchAppsInput = z.infer<typeof SearchAppsInput>;
export type GetMetricSetInput = z.infer<typeof GetMetricSetInput>;
export type FetchReleaseFilterOptionsInput = z.infer<typeof FetchReleaseFilterOptionsInput>;
export type QueryMetricSetInput = z.infer<typeof QueryMetricSetInput>;
export type ListAnomaliesInput = z.infer<typeof ListAnomaliesInput>;
export type SearchErrorIssuesInput = z.infer<typeof SearchErrorIssuesInput>;
export type SearchErrorReportsInput = z.infer<typeof SearchErrorReportsInput>;

export interface McpTool<TInput, TOutput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<TOutput>;
}

export function createSearchAppsTool(
  options: ClientOptions = {}
): McpTool<SearchAppsInput, SearchAccessibleAppsResponse> {
  return {
    name: "apps_search",
    description: "Searches for the Play apps accessible by the authenticated user, with pagination.",
    method: "GET",
    path: "/v1alpha1/apps:search",
    operationId: "playdeveloperreporting.apps.search",
    inputSchema: SearchAppsInput,
    handler: async (input: SearchAppsInput): Promise<SearchAccessibleAppsResponse> => {
      const parsed = SearchAppsInput.parse(input);
      return new PlayDeveloperReportingClient(options).searchApps(parsed);
    },
  };
}

export function createGetMetricSetTool(options: ClientOptions = {}): McpTool<GetMetricSetInput, MetricSet> {
  return {
    name: "vitals_stuck_background_wakelock_rate_get",
    description: "Describes the properties of the stuck background wakelock rate metric set.",
    method: "GET",
    path: "/v1alpha1/{name}",
    operationId: "playdeveloperreporting.vitals.stuckbackgroundwakelockrate.get",
    inputSchema: GetMetricSetInput,
    handler: async (input: GetMetricSetInput): Promise<MetricSet> => {
      const parsed = GetMetricSetInput.parse(input);
      return new PlayDeveloperReportingClient(options).getMetricSet(parsed);
    },
  };
}

export function createFetchReleaseFilterOptionsTool(
  options: ClientOptions = {}
): McpTool<FetchReleaseFilterOptionsInput, ReleaseFilterOptions> {
  return {
    name: "apps_fetch_release_filter_options",
    description: "Describes the filtering options available for releases and version codes of an app.",
    method: "GET",
    path: "/v1alpha1/{name}:fetchReleaseFilterOptions",
    operationId: "playdeveloperreporting.apps.fetchReleaseFilterOptions",
    inputSchema: FetchReleaseFilterOptionsInput,
    handler: async (input: FetchReleaseFilterOptionsInput): Promise<ReleaseFilterOptions> => {
      const parsed = FetchReleaseFilterOptionsInput.parse(input);
      return new PlayDeveloperReportingClient(options).fetchReleaseFilterOptions(parsed);
    },
  };
}

export function createQueryMetricSetTool(
  options: ClientOptions = {}
): McpTool<QueryMetricSetInput, QueryMetricSetResponse> {
  return {
    name: "vitals_stuck_background_wakelock_rate_query",
    description: "Queries the metrics stored in the stuck background wakelock rate metric set.",
    method: "POST",
    path: "/v1alpha1/{name}:query",
    operationId: "playdeveloperreporting.vitals.stuckbackgroundwakelockrate.query",
    inputSchema: QueryMetricSetInput,
    handler: async (input: QueryMetricSetInput): Promise<QueryMetricSetResponse> => {
      const parsed = QueryMetricSetInput.parse(input);
      const body: QueryMetricSetRequest = parsed.body ?? {};
      return new PlayDeveloperReportingClient(options).queryMetricSet({ ...parsed, body });
    },
  };
}

export function createListAnomaliesTool(
  options: ClientOptions = {}
): McpTool<ListAnomaliesInput, ListAnomaliesResponse> {
  return {
    name: "anomalies_list",
    description: "Lists anomalies detected in any dataset of an app, with filtering and pagination.",
    method: "GET",
    path: "/v1alpha1/{parent}/anomalies",
    operationId: "playdeveloperreporting.anomalies.list",
    inputSchema: ListAnomaliesInput,
    handler: async (input: ListAnomaliesInput): Promise<ListAnomaliesResponse> => {
      const parsed = ListAnomaliesInput.parse(input);
      return new PlayDeveloperReportingClient(options).listAnomalies(parsed);
    },
  };
}

export function createSearchErrorIssuesTool(
  options: ClientOptions = {}
): McpTool<SearchErrorIssuesInput, SearchErrorIssuesResponse> {
  return {
    name: "vitals_error_issues_search",
    description: "Searches the error issues into which received error reports have been grouped.",
    method: "GET",
    path: "/v1alpha1/{parent}/errorIssues:search",
    operationId: "playdeveloperreporting.vitals.errors.issues.search",
    inputSchema: SearchErrorIssuesInput,
    handler: async (input: SearchErrorIssuesInput): Promise<SearchErrorIssuesResponse> => {
      const parsed = SearchErrorIssuesInput.parse(input);
      return new PlayDeveloperReportingClient(options).searchErrorIssues(parsed);
    },
  };
}

export function createSearchErrorReportsTool(
  options: ClientOptions = {}
): McpTool<SearchErrorReportsInput, SearchErrorReportsResponse> {
  return {
    name: "vitals_error_reports_search",
    description: "Searches the individual error reports received for an app, with filtering and pagination.",
    method: "GET",
    path: "/v1alpha1/{parent}/errorReports:search",
    operationId: "playdeveloperreporting.vitals.errors.reports.search",
    inputSchema: SearchErrorReportsInput,
    handler: async (input: SearchErrorReportsInput): Promise<SearchErrorReportsResponse> => {
      const parsed = SearchErrorReportsInput.parse(input);
      return new PlayDeveloperReportingClient(options).searchErrorReports(parsed);
    },
  };
}

export type AnyMcpTool = McpTool<unknown, unknown>;

export const MCP_TOOLS: readonly AnyMcpTool[] = [
  createSearchAppsTool() as AnyMcpTool,
  createGetMetricSetTool() as AnyMcpTool,
  createFetchReleaseFilterOptionsTool() as AnyMcpTool,
  createQueryMetricSetTool() as AnyMcpTool,
  createListAnomaliesTool() as AnyMcpTool,
  createSearchErrorIssuesTool() as AnyMcpTool,
  createSearchErrorReportsTool() as AnyMcpTool,
];

export function findTool(name: string): AnyMcpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

export type {
  App,
  Anomaly,
  ErrorIssue,
  ErrorReport,
  ListAnomaliesResponse,
  MetricSet,
  QueryMetricSetRequest,
  QueryMetricSetResponse,
  ReleaseFilterOptions,
  SearchAccessibleAppsResponse,
  SearchErrorIssuesResponse,
  SearchErrorReportsResponse,
};
