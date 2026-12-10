import { z } from "zod";
import {
  AnalyticsDataClient,
  type AudienceExport,
  type ClientOptions,
  type QueryParams,
} from "./client.js";

const QueryParamShape = {
  alt: z.enum(["json", "media", "proto"]).optional().describe("Data format for response."),
  xgafv: z.enum(["1", "2"]).optional().describe("V1 error format ($.xgafv)."),
  accessToken: z.string().optional().describe("OAuth access token (access_token)."),
  callback: z.string().optional().describe("JSONP callback name."),
  fields: z.string().optional().describe("Selector specifying which fields to include in a partial response."),
  key: z.string().optional().describe("API key identifying your project."),
  oauthToken: z.string().optional().describe("OAuth 2.0 token for the current user (oauth_token)."),
  prettyPrint: z.boolean().optional().describe("Returns response with indentations and line breaks."),
  quotaUser: z.string().max(40).optional().describe("Arbitrary string used for quota purposes."),
  uploadType: z.string().optional().describe('Legacy upload protocol for media (e.g. "media", "multipart").'),
  uploadProtocol: z.string().optional().describe('Upload protocol for media (e.g. "raw", "multipart").'),
} as const;

interface QueryInput {
  alt?: "json" | "media" | "proto";
  xgafv?: "1" | "2";
  accessToken?: string;
  callback?: string;
  fields?: string;
  key?: string;
  oauthToken?: string;
  prettyPrint?: boolean;
  quotaUser?: string;
  uploadType?: string;
  uploadProtocol?: string;
}

function toQuery(input: QueryInput): QueryParams {
  return {
    "alt": input.alt,
    "$.xgafv": input.xgafv,
    "access_token": input.accessToken,
    "callback": input.callback,
    "fields": input.fields,
    "key": input.key,
    "oauth_token": input.oauthToken,
    "prettyPrint": input.prettyPrint,
    "quotaUser": input.quotaUser,
    "uploadType": input.uploadType,
    "upload_protocol": input.uploadProtocol,
  };
}

const ResourceName = z
  .string()
  .min(1)
  .describe('Resource name such as "properties/1234/audienceExports/5678".');

const PropertyName = z.string().min(1).describe('GA4 property identifier such as "properties/1234".');

const DateRangeInput = z
  .object({
    startDate: z.string().optional().describe('Inclusive start date: YYYY-MM-DD, "NdaysAgo", "yesterday" or "today".'),
    endDate: z.string().optional().describe('Inclusive end date: YYYY-MM-DD, "NdaysAgo", "yesterday" or "today".'),
    name: z.string().optional().describe("Date range name used in the response."),
  })
  .strict();

const DimensionInput = z
  .object({
    name: z.string().optional().describe('Dimension API name, for example "eventName" or "country".'),
  })
  .strict();

const MetricInput = z
  .object({
    name: z.string().optional().describe('Metric API name, for example "eventCount" or "sessions".'),
    expression: z.string().optional().describe("Mathematical expression for a derived metric."),
    invisible: z.boolean().optional().describe("Hide the metric column but keep it usable in filters."),
  })
  .strict();

const OrderByInput = z
  .object({
    desc: z.boolean().optional().describe("Sort descending when true."),
    dimension: z
      .object({ dimensionName: z.string().optional(), orderType: z.string().optional() })
      .strict()
      .optional()
      .describe("Sort by dimension values."),
    metric: z.object({ metricName: z.string().optional() }).strict().optional().describe("Sort by metric values."),
  })
  .strict();

const FilterExpressionInput: z.ZodType<{
  filter?: {
    fieldName?: string;
    stringFilter?: { matchType?: string; value?: string; caseSensitive?: boolean };
    inListFilter?: { values?: string[]; caseSensitive?: boolean };
    numericFilter?: { operation?: string; value?: { int64Value?: string; doubleValue?: number } };
  };
}> = z
  .object({
    filter: z
      .object({
        fieldName: z.string().optional().describe("Dimension or metric name to filter on."),
        stringFilter: z
          .object({
            matchType: z.string().optional(),
            value: z.string().optional(),
            caseSensitive: z.boolean().optional(),
          })
          .strict()
          .optional(),
        inListFilter: z
          .object({ values: z.array(z.string()).optional(), caseSensitive: z.boolean().optional() })
          .strict()
          .optional(),
        numericFilter: z
          .object({
            operation: z.string().optional(),
            value: z
              .object({ int64Value: z.string().optional(), doubleValue: z.number().optional() })
              .strict()
              .optional(),
          })
          .strict()
          .optional(),
      })
      .strict()
      .optional()
      .describe("A primitive filter."),
  })
  .strict();

const CohortSpecInput = z
  .object({
    cohorts: z
      .array(
        z
          .object({
            name: z.string().optional(),
            dimension: z.string().optional(),
            dateRange: DateRangeInput.optional(),
          })
          .strict()
      )
      .optional(),
    cohortsRange: z
      .object({
        granularity: z.enum(["GRANULARITY_UNSPECIFIED", "DAILY", "WEEKLY", "MONTHLY"]).optional(),
        startOffset: z.number().int().optional(),
        endOffset: z.number().int().optional(),
      })
      .strict()
      .optional(),
    cohortReportSettings: z.object({ accumulate: z.boolean().optional() }).strict().optional(),
  })
  .strict();

const PivotInput = z
  .object({
    fieldNames: z.array(z.string()).optional().describe("Visible dimension columns in the pivot."),
    orderBys: z.array(OrderByInput).optional(),
    offset: z.string().optional().describe("Row count of the start row (int64 as string)."),
    limit: z.string().optional().describe("Unique dimension combinations to return (int64 as string)."),
    metricAggregations: z.array(z.string()).optional(),
  })
  .strict();

const MetricAggregations = z
  .array(z.enum(["METRIC_AGGREGATION_UNSPECIFIED", "TOTAL", "MINIMUM", "MAXIMUM", "COUNT"]))
  .optional();

const RunReportRequestBody = z
  .object({
    property: PropertyName.optional(),
    dimensions: z.array(DimensionInput).optional(),
    metrics: z.array(MetricInput).optional(),
    dateRanges: z.array(DateRangeInput).optional(),
    dimensionFilter: FilterExpressionInput.optional(),
    metricFilter: FilterExpressionInput.optional(),
    offset: z.string().optional(),
    limit: z.string().optional(),
    metricAggregations: MetricAggregations,
    orderBys: z.array(OrderByInput).optional(),
    currencyCode: z.string().optional(),
    cohortSpec: CohortSpecInput.optional(),
    keepEmptyRows: z.boolean().optional(),
    returnPropertyQuota: z.boolean().optional(),
  })
  .strict();

const RunPivotReportRequestBody = z
  .object({
    property: PropertyName.optional(),
    dimensions: z.array(DimensionInput).optional(),
    metrics: z.array(MetricInput).optional(),
    dateRanges: z.array(DateRangeInput).optional(),
    pivots: z.array(PivotInput).optional(),
    dimensionFilter: FilterExpressionInput.optional(),
    metricFilter: FilterExpressionInput.optional(),
    currencyCode: z.string().optional(),
    cohortSpec: CohortSpecInput.optional(),
    keepEmptyRows: z.boolean().optional(),
    returnPropertyQuota: z.boolean().optional(),
  })
  .strict();

const RunRealtimeReportRequestBody = z
  .object({
    dimensions: z.array(DimensionInput).optional(),
    metrics: z.array(MetricInput).optional(),
    dimensionFilter: FilterExpressionInput.optional(),
    metricFilter: FilterExpressionInput.optional(),
    limit: z.string().optional(),
    metricAggregations: MetricAggregations,
    orderBys: z.array(OrderByInput).optional(),
    returnPropertyQuota: z.boolean().optional(),
    minuteRanges: z
      .array(
        z
          .object({
            startMinutesAgo: z.number().int().optional(),
            endMinutesAgo: z.number().int().optional(),
            name: z.string().optional(),
          })
          .strict()
      )
      .optional(),
  })
  .strict();

const AudienceExportBody = z
  .object({
    audience: z.string().optional().describe("Audience resource name being exported."),
    dimensions: z
      .array(z.object({ dimensionName: z.string().optional() }).strict())
      .optional()
      .describe("Dimensions requested and displayed in the query response."),
  })
  .strict();

const CheckCompatibilityRequestBody = z
  .object({
    dimensions: z.array(DimensionInput).optional(),
    metrics: z.array(MetricInput).optional(),
    dimensionFilter: FilterExpressionInput.optional(),
    metricFilter: FilterExpressionInput.optional(),
    compatibilityFilter: z.enum(["COMPATIBILITY_UNSPECIFIED", "COMPATIBLE", "INCOMPATIBLE"]).optional(),
  })
  .strict();

export const GetAudienceExportInput = z.object({ name: ResourceName, ...QueryParamShape }).strict();
export type GetAudienceExportInput = z.infer<typeof GetAudienceExportInput>;

export const QueryAudienceExportInput = z
  .object({
    name: ResourceName,
    body: z
      .object({
        limit: z.string().optional().describe("Rows to return (int64 as string)."),
        offset: z.string().optional().describe("Row count of the start row (int64 as string)."),
      })
      .strict()
      .describe("QueryAudienceExportRequest body."),
    ...QueryParamShape,
  })
  .strict();
export type QueryAudienceExportInput = z.infer<typeof QueryAudienceExportInput>;

export const ListAudienceExportsInput = z
  .object({
    parent: PropertyName,
    pageSize: z.number().int().min(1).max(1000).optional().describe("Maximum audience exports to return."),
    pageToken: z.string().optional().describe("Token from a previous ListAudienceExports call."),
    ...QueryParamShape,
  })
  .strict();
export type ListAudienceExportsInput = z.infer<typeof ListAudienceExportsInput>;

export const CreateAudienceExportInput = z
  .object({ parent: PropertyName, body: AudienceExportBody, ...QueryParamShape })
  .strict();
export type CreateAudienceExportInput = z.infer<typeof CreateAudienceExportInput>;

export const BatchRunPivotReportsInput = z
  .object({
    property: PropertyName,
    body: z.object({ requests: z.array(RunPivotReportRequestBody).optional() }).strict(),
    ...QueryParamShape,
  })
  .strict();
export type BatchRunPivotReportsInput = z.infer<typeof BatchRunPivotReportsInput>;

export const BatchRunReportsInput = z
  .object({
    property: PropertyName,
    body: z.object({ requests: z.array(RunReportRequestBody).optional() }).strict(),
    ...QueryParamShape,
  })
  .strict();
export type BatchRunReportsInput = z.infer<typeof BatchRunReportsInput>;

export const CheckCompatibilityInput = z
  .object({ property: PropertyName, body: CheckCompatibilityRequestBody, ...QueryParamShape })
  .strict();
export type CheckCompatibilityInput = z.infer<typeof CheckCompatibilityInput>;

export const RunPivotReportInput = z
  .object({ property: PropertyName, body: RunPivotReportRequestBody, ...QueryParamShape })
  .strict();
export type RunPivotReportInput = z.infer<typeof RunPivotReportInput>;

export const RunRealtimeReportInput = z
  .object({ property: PropertyName, body: RunRealtimeReportRequestBody, ...QueryParamShape })
  .strict();
export type RunRealtimeReportInput = z.infer<typeof RunRealtimeReportInput>;

export const RunReportInput = z
  .object({ property: PropertyName, body: RunReportRequestBody, ...QueryParamShape })
  .strict();
export type RunReportInput = z.infer<typeof RunReportInput>;

export interface McpTool<TInput, TOutput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<TOutput>;
}

export function createMcpTools(options: ClientOptions = {}) {
  const make = <TInput extends QueryInput, TOutput>(config: {
    name: string;
    description: string;
    method: string;
    path: string;
    operationId: string;
    inputSchema: z.ZodType<TInput>;
    invoke: (client: AnalyticsDataClient, input: TInput) => Promise<TOutput>;
  }): McpTool<TInput, TOutput> => ({
    name: config.name,
    description: config.description,
    method: config.method,
    path: config.path,
    operationId: config.operationId,
    inputSchema: config.inputSchema,
    handler: async (input: TInput): Promise<TOutput> => {
      const parsed = config.inputSchema.parse(input);
      return config.invoke(new AnalyticsDataClient(options), parsed);
    },
  });

  return [
    make({
      name: "audience_exports_get",
      description: "Gets configuration metadata about a specific audience export.",
      method: "GET",
      path: "/v1beta/{name}",
      operationId: "analyticsdata.properties.audienceExports.get",
      inputSchema: GetAudienceExportInput,
      invoke: (client, input) => client.getAudienceExport(input.name, toQuery(input)),
    }),
    make({
      name: "audience_exports_query",
      description: "Retrieves an audience export of users.",
      method: "POST",
      path: "/v1beta/{name}:query",
      operationId: "analyticsdata.properties.audienceExports.query",
      inputSchema: QueryAudienceExportInput,
      invoke: (client, input) => client.queryAudienceExport(input.name, input.body, toQuery(input)),
    }),
    make({
      name: "audience_exports_list",
      description: "Lists all audience exports for a property.",
      method: "GET",
      path: "/v1beta/{parent}/audienceExports",
      operationId: "analyticsdata.properties.audienceExports.list",
      inputSchema: ListAudienceExportsInput,
      invoke: (client, input) =>
        client.listAudienceExports(input.parent, { pageSize: input.pageSize, pageToken: input.pageToken }, toQuery(input)),
    }),
    make({
      name: "audience_exports_create",
      description: "Creates an audience export for later retrieval.",
      method: "POST",
      path: "/v1beta/{parent}/audienceExports",
      operationId: "analyticsdata.properties.audienceExports.create",
      inputSchema: CreateAudienceExportInput,
      invoke: (client, input) => client.createAudienceExport(input.parent, input.body as AudienceExport, toQuery(input)),
    }),
    make({
      name: "properties_batch_run_pivot_reports",
      description: "Returns multiple pivot reports in a batch.",
      method: "POST",
      path: "/v1beta/{property}:batchRunPivotReports",
      operationId: "analyticsdata.properties.batchRunPivotReports",
      inputSchema: BatchRunPivotReportsInput,
      invoke: (client, input) => client.batchRunPivotReports(input.property, input.body, toQuery(input)),
    }),
    make({
      name: "properties_batch_run_reports",
      description: "Returns multiple reports in a batch.",
      method: "POST",
      path: "/v1beta/{property}:batchRunReports",
      operationId: "analyticsdata.properties.batchRunReports",
      inputSchema: BatchRunReportsInput,
      invoke: (client, input) => client.batchRunReports(input.property, input.body, toQuery(input)),
    }),
    make({
      name: "properties_check_compatibility",
      description: "Lists dimensions and metrics that can be added to a report request and maintain compatibility.",
      method: "POST",
      path: "/v1beta/{property}:checkCompatibility",
      operationId: "analyticsdata.properties.checkCompatibility",
      inputSchema: CheckCompatibilityInput,
      invoke: (client, input) => client.checkCompatibility(input.property, input.body, toQuery(input)),
    }),
    make({
      name: "properties_run_pivot_report",
      description: "Returns a customized pivot report of your Google Analytics event data.",
      method: "POST",
      path: "/v1beta/{property}:runPivotReport",
      operationId: "analyticsdata.properties.runPivotReport",
      inputSchema: RunPivotReportInput,
      invoke: (client, input) => client.runPivotReport(input.property, input.body, toQuery(input)),
    }),
    make({
      name: "properties_run_realtime_report",
      description: "Returns a customized report of realtime event data for your property.",
      method: "POST",
      path: "/v1beta/{property}:runRealtimeReport",
      operationId: "analyticsdata.properties.runRealtimeReport",
      inputSchema: RunRealtimeReportInput,
      invoke: (client, input) => client.runRealtimeReport(input.property, input.body, toQuery(input)),
    }),
    make({
      name: "properties_run_report",
      description: "Returns a customized report of your Google Analytics event data.",
      method: "POST",
      path: "/v1beta/{property}:runReport",
      operationId: "analyticsdata.properties.runReport",
      inputSchema: RunReportInput,
      invoke: (client, input) => client.runReport(input.property, input.body, toQuery(input)),
    }),
  ];
}

export const MCP_TOOLS = createMcpTools();

export function findTool(name: string) {
  return MCP_TOOLS.find((entry) => entry.name === name);
}
