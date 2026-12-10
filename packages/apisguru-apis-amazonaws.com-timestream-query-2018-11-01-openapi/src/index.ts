export {
  DEFAULT_BASE_URL,
  DEFAULT_REGION,
  SDK_ENDPOINTS,
  TimestreamQueryApiError,
  TimestreamQueryClient,
  createClient,
} from "./client";

export { appendQuery, resolveSameOrigin, sanitizeHeaderValue, splitTargetTemplate } from "./transport";

export type { QueryParams, QueryValue, TargetTemplate } from "./transport";

export type {
  AmazonResourceName,
  ClientToken,
  ColumnInfo,
  Datum,
  DimensionMapping,
  DimensionValueType,
  Endpoint,
  EndpointSpec,
  ErrorReportConfiguration,
  ErrorReportLocation,
  ExecutionStats,
  JsonObject,
  MeasureValueType,
  MixedMeasureMapping,
  MultiMeasureAttributeMapping,
  MultiMeasureMappings,
  NotificationConfiguration,
  PaginationToken,
  ParameterMapping,
  QueryId,
  QueryStatus,
  QueryString,
  RequestOptions,
  Row,
  S3EncryptionOption,
  S3ReportLocation,
  ScalarMeasureValueType,
  ScalarType,
  ScheduleConfiguration,
  ScheduledQuery,
  ScheduledQueryDescription,
  ScheduledQueryRunStatus,
  ScheduledQueryRunSummary,
  ScheduledQueryState,
  SdkEndpoint,
  SelectColumn,
  TargetConfiguration,
  TargetDestination,
  TimestreamConfiguration,
  TimestreamDestination,
  TimestreamQueryClientConfig,
  TimestampTime,
  Type,
} from "./client";

export { MCP_TOOLS, callTool, findTool, getSharedClient, listTools } from "./mcp";

export type { McpTool } from "./mcp";
