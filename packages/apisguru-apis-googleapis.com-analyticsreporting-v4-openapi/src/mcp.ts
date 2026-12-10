import { z } from "zod";
import {
  ApiError,
  AnalyticsReportingClient,
  type ClientOptions,
  type GetReportsRequest,
  type GetReportsResponse,
  type SearchUserActivityRequest,
  type SearchUserActivityResponse,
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

/** Semantic MCP server exposing every operation of the Analytics Reporting API v4. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-analyticsreporting-v4-openapi";
const SERVER_VERSION = "0.0.1";

const googleQuerySchema = z
  .object({
    dollarXgafv: z.enum(["1", "2"]).optional().describe('V1 error format ("1" or "2")'),
    accessToken: z.string().min(1).optional().describe("OAuth access token"),
    alt: z.enum(["json", "media", "proto"]).optional().describe("Data format for the response"),
    callback: z.string().min(1).optional().describe("JSONP callback name"),
    fields: z.string().min(1).optional().describe("Selector for the fields of a partial response"),
    key: z.string().min(1).optional().describe("API key for the project"),
    oauthToken: z.string().min(1).optional().describe("OAuth 2.0 token for the current user"),
    prettyPrint: z.boolean().optional().describe("Return the response with indentation"),
    quotaUser: z.string().max(40).optional().describe("Arbitrary quota bucket identifier"),
    uploadProtocol: z.string().min(1).optional().describe("Upload protocol"),
    uploadType: z.string().min(1).optional().describe("Legacy upload protocol"),
  })
  .strict();

const dateRangeSchema = z
  .object({
    startDate: z.string().optional().describe("Start date, YYYY-MM-DD"),
    endDate: z.string().optional().describe("End date, YYYY-MM-DD"),
  })
  .strict();

const dimensionSchema = z
  .object({
    name: z.string().optional().describe("Dimension name, e.g. ga:browser"),
    histogramBuckets: z.array(z.string()).optional().describe("Histogram bucket boundaries"),
  })
  .strict();

const metricSchema = z
  .object({
    expression: z.string().optional().describe("Metric expression, e.g. ga:users"),
    alias: z.string().optional().describe("Alternate name usable in sorting and filtering"),
    formattingType: z
      .enum(["METRIC_TYPE_UNSPECIFIED", "INTEGER", "FLOAT", "CURRENCY", "PERCENT", "TIME"])
      .optional()
      .describe("How the metric expression should be formatted"),
  })
  .strict();

const reportRequestSchema = z
  .object({
    viewId: z.string().optional().describe("Analytics view (profile) ID"),
    dateRanges: z.array(dateRangeSchema).optional().describe("Up to two date ranges"),
    dimensions: z.array(dimensionSchema).optional().describe("Up to nine dimensions"),
    metrics: z.array(metricSchema).optional().describe("Up to ten metrics"),
    pageSize: z.number().int().optional().describe("Maximum number of rows to return"),
    pageToken: z.string().optional().describe("Continuation token from nextPageToken"),
    samplingLevel: z
      .enum(["SAMPLING_UNSPECIFIED", "DEFAULT", "SMALL", "LARGE"])
      .optional()
      .describe("Desired sample size"),
    includeEmptyRows: z.boolean().optional().describe("Include rows whose metrics are all zero"),
    hideTotals: z.boolean().optional().describe("Hide totals for every date range"),
    hideValueRanges: z.boolean().optional().describe("Hide minimum and maximum value ranges"),
    filtersExpression: z.string().optional().describe("Dimension or metric filter expression"),
    cohortGroup: z.record(z.unknown()).optional().describe("Cohort group definition"),
    dimensionFilterClauses: z.array(z.record(z.unknown())).optional().describe("ANDed dimension filters"),
    metricFilterClauses: z.array(z.record(z.unknown())).optional().describe("ANDed metric filters"),
    orderBys: z.array(z.record(z.unknown())).optional().describe("Row sort order"),
    pivots: z.array(z.record(z.unknown())).optional().describe("Up to two pivot definitions"),
    segments: z.array(z.record(z.unknown())).optional().describe("Up to four segment definitions"),
  })
  .strict();

const batchGetSchema = z
  .object({
    reportRequests: z.array(reportRequestSchema).optional().describe("Up to five report requests"),
    useResourceQuotas: z.boolean().optional().describe("Enable resource based quotas"),
    params: googleQuerySchema.optional().describe("Shared Google discovery query parameters"),
  })
  .strict();

const userSchema = z
  .object({
    type: z
      .enum(["USER_ID_TYPE_UNSPECIFIED", "USER_ID", "CLIENT_ID"])
      .optional()
      .describe("Type of the user identifier"),
    userId: z.string().optional().describe("Unique user id to query"),
  })
  .strict();

const userActivitySearchSchema = z
  .object({
    viewId: z.string().optional().describe("Analytics view (profile) ID"),
    user: userSchema.optional().describe("User whose activity is requested"),
    dateRange: dateRangeSchema.optional().describe("Date range for the activity query"),
    pageSize: z.number().int().optional().describe("Maximum number of rows per page"),
    pageToken: z.string().optional().describe("Continuation token from nextPageToken"),
    activityTypes: z
      .array(z.enum(["ACTIVITY_TYPE_UNSPECIFIED", "PAGEVIEW", "SCREENVIEW", "GOAL", "ECOMMERCE", "EVENT"]))
      .optional()
      .describe("Activity types to include"),
    params: googleQuerySchema.optional().describe("Shared Google discovery query parameters"),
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
export function createMcpTools(client: AnalyticsReportingClient): readonly McpTool[] {
  return [
    {
      name: "reports_batch_get",
      description:
        "Returns Analytics report data for up to five report requests via POST /v4/reports:batchGet.",
      method: "POST",
      path: "/v4/reports:batchGet",
      operationId: "analyticsreporting.reports.batchGet",
      inputSchema: batchGetSchema,
      handler: (input) =>
        run(batchGetSchema, input, async (parsed): Promise<GetReportsResponse> => {
          const body: GetReportsRequest = {
            reportRequests: parsed.reportRequests,
            useResourceQuotas: parsed.useResourceQuotas,
          };
          return client.batchGetReports(body, parsed.params);
        }),
    },
    {
      name: "user_activity_search",
      description:
        "Returns User Activity data for one user via POST /v4/userActivity:search.",
      method: "POST",
      path: "/v4/userActivity:search",
      operationId: "analyticsreporting.userActivity.search",
      inputSchema: userActivitySearchSchema,
      handler: (input) =>
        run(userActivitySearchSchema, input, async (parsed): Promise<SearchUserActivityResponse> => {
          const body: SearchUserActivityRequest = {
            viewId: parsed.viewId,
            user: parsed.user,
            dateRange: parsed.dateRange,
            pageSize: parsed.pageSize,
            pageToken: parsed.pageToken,
            activityTypes: parsed.activityTypes,
          };
          return client.searchUserActivity(body, parsed.params);
        }),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: AnalyticsReportingClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new AnalyticsReportingClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new AnalyticsReportingClient());

export type { ClientOptions };
