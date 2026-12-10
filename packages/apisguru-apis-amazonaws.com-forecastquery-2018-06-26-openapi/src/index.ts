export {
  DEFAULT_BASE_URL,
  DEFAULT_REGION,
  ForecastQueryApiError,
  ForecastQueryClient,
  SDK_ENDPOINTS,
  TARGET_HEADER,
  createClient,
} from "./client";

export { appendQuery, resolveSameOrigin, splitTemplate } from "./url";

export type { QueryParams, QueryValue, TemplateParts } from "./url";

export type {
  Arn,
  AttributeName,
  AttributeValue,
  DataPoint,
  DateTime,
  Double,
  EndpointSpec,
  Filters,
  Forecast,
  ForecastQueryClientConfig,
  JsonObject,
  LongArn,
  NextToken,
  Predictions,
  QueryForecastRequest,
  QueryForecastResponse,
  QueryWhatIfForecastRequest,
  QueryWhatIfForecastResponse,
  RequestOptions,
  SdkEndpoint,
  TimeSeries,
  Timestamp,
} from "./client";

export { MCP_TOOLS, callTool, findTool, getSharedClient, listTools } from "./mcp";

export type { ForecastQueryFilters, McpTool } from "./mcp";
