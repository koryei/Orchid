import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type FetchMultiDailyMetricsTimeSeriesResponse,
  type GetDailyMetricsTimeSeriesResponse,
  type ListSearchKeywordImpressionsMonthlyResponse,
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

/** Semantic MCP server exposing every operation of the Business Profile Performance API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-businessprofileperformance-v1-openapi";
const SERVER_VERSION = "0.0.1";

const dailyMetricSchema = z.enum([
  "DAILY_METRIC_UNKNOWN",
  "BUSINESS_IMPRESSIONS_DESKTOP_MAPS",
  "BUSINESS_IMPRESSIONS_DESKTOP_SEARCH",
  "BUSINESS_IMPRESSIONS_MOBILE_MAPS",
  "BUSINESS_IMPRESSIONS_MOBILE_SEARCH",
  "BUSINESS_CONVERSATIONS",
  "BUSINESS_DIRECTION_REQUESTS",
  "CALL_CLICKS",
  "WEBSITE_CLICKS",
  "BUSINESS_BOOKINGS",
  "BUSINESS_FOOD_ORDERS",
  "BUSINESS_FOOD_MENU_CLICKS",
]);

const dayOfWeekSchema = z.enum([
  "DAY_OF_WEEK_UNSPECIFIED",
  "MONDAY",
  "TUESDAY",
  "WEDNESDAY",
  "THURSDAY",
  "FRIDAY",
  "SATURDAY",
  "SUNDAY",
]);

const dateSchema = z
  .object({
    day: z.number().int().min(0).max(31).optional().describe("Day of a month (1-31), or 0"),
    month: z.number().int().min(0).max(12).optional().describe("Month of a year (1-12), or 0"),
    year: z.number().int().min(0).max(9999).optional().describe("Year (1-9999), or 0"),
  })
  .strict();

const timeOfDaySchema = z
  .object({
    hours: z.number().int().min(0).max(24).optional(),
    minutes: z.number().int().min(0).max(59).optional(),
    nanos: z.number().int().min(0).max(999_999_999).optional(),
    seconds: z.number().int().min(0).max(60).optional(),
  })
  .strict();

const commonShape = {
  xgafv: z.enum(["1", "2"]).optional().describe("V1 error format"),
  accessToken: z.string().min(1).optional().describe("OAuth access token"),
  alt: z.enum(["json", "media", "proto"]).optional().describe("Data format for response"),
  callback: z.string().min(1).optional().describe("JSONP callback"),
  fields: z.string().min(1).optional().describe("Partial response field selector"),
  key: z.string().min(1).optional().describe("API key for the project"),
  oauthToken: z.string().min(1).optional().describe("OAuth 2.0 token for the current user"),
  prettyPrint: z.boolean().optional().describe("Pretty-print the response"),
  quotaUser: z.string().max(40).optional().describe("Quota-tracking string (max 40 chars)"),
  uploadProtocol: z.string().min(1).optional().describe("Upload protocol (raw, multipart)"),
  uploadType: z.string().min(1).optional().describe("Legacy upload protocol"),
};

const fetchMultiSchema = z
  .object({
    location: z
      .string()
      .min(1)
      .describe("Required. Location in the form locations/{location_id}"),
    dailyMetrics: z
      .array(dailyMetricSchema)
      .min(1)
      .optional()
      .describe("Required. Metrics to retrieve time series for"),
    dailyRange: z
      .object({ startDate: dateSchema.optional(), endDate: dateSchema.optional() })
      .strict()
      .optional()
      .describe("Inclusive date range for the time series"),
    ...commonShape,
  })
  .strict();

const getDailySchema = z
  .object({
    name: z.string().min(1).describe("Required. Location in the form locations/{location_id}"),
    dailyMetric: dailyMetricSchema.optional().describe("Required. Metric to retrieve"),
    dailyRange: z
      .object({ startDate: dateSchema.optional(), endDate: dateSchema.optional() })
      .strict()
      .optional()
      .describe("Inclusive date range for the time series"),
    dailySubEntityType: z
      .object({ dayOfWeek: dayOfWeekSchema.optional(), timeOfDay: timeOfDaySchema.optional() })
      .strict()
      .optional()
      .describe("Optional breakdown by day of week and time of day"),
    ...commonShape,
  })
  .strict();

const listKeywordsSchema = z
  .object({
    parent: z.string().min(1).describe("Required. Location in the form locations/{location_id}"),
    monthlyRange: z
      .object({ startMonth: dateSchema.optional(), endMonth: dateSchema.optional() })
      .strict()
      .optional()
      .describe("Inclusive month range"),
    pageSize: z.number().int().min(1).max(100).optional().describe("Optional. Page size (max 100)"),
    pageToken: z.string().min(1).optional().describe("Optional. Next-page token"),
    ...commonShape,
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
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "fetch_multi_daily_metrics_time_series",
      description:
        "Returns the values for each date from a given time range for several daily metrics of one location.",
      method: "GET",
      path: "/v1/{location}:fetchMultiDailyMetricsTimeSeries",
      operationId: "businessprofileperformance.locations.fetchMultiDailyMetricsTimeSeries",
      inputSchema: fetchMultiSchema,
      handler: (input) =>
        run(fetchMultiSchema, input, async (parsed): Promise<FetchMultiDailyMetricsTimeSeriesResponse> =>
          client.fetchMultiDailyMetricsTimeSeries(parsed)
        ),
    },
    {
      name: "get_daily_metrics_time_series",
      description:
        "Returns the values for each date from a given time range for a single daily metric of one location.",
      method: "GET",
      path: "/v1/{name}:getDailyMetricsTimeSeries",
      operationId: "businessprofileperformance.locations.getDailyMetricsTimeSeries",
      inputSchema: getDailySchema,
      handler: (input) =>
        run(getDailySchema, input, async (parsed): Promise<GetDailyMetricsTimeSeriesResponse> =>
          client.getDailyMetricsTimeSeries(parsed)
        ),
    },
    {
      name: "list_search_keyword_impressions_monthly",
      description:
        "Returns the search keywords used to find a business in search or maps, with monthly aggregated impressions.",
      method: "GET",
      path: "/v1/{parent}/searchkeywords/impressions/monthly",
      operationId: "businessprofileperformance.locations.searchkeywords.impressions.monthly.list",
      inputSchema: listKeywordsSchema,
      handler: (input) =>
        run(
          listKeywordsSchema,
          input,
          async (parsed): Promise<ListSearchKeywordImpressionsMonthlyResponse> =>
            client.listSearchKeywordImpressionsMonthly(parsed)
        ),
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
