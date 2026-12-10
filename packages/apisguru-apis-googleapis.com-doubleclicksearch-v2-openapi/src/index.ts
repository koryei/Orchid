/**
 * Public entry point of the Search Ads 360 (DoubleClick Search) API v2 package.
 *
 * Re-exports the zero-dependency SDK client, its types, and the semantic MCP
 * server tools.
 */
export {
  DoubleClickSearchClient,
  DoubleClickSearchError,
  SDK_ENDPOINTS,
  buildUrl,
  commonQuery,
  splitParams,
} from "./client";
export type {
  Availability,
  CommonParameters,
  Conversion,
  ConversionGetByCustomerIdParams,
  ConversionGetParams,
  ConversionList,
  CustomDimension,
  CustomMetric,
  DoubleClickSearchClientOptions,
  IdMappingFile,
  ParamValue,
  QueryParams,
  Report,
  ReportApiColumnSpec,
  ReportFile,
  ReportFilter,
  ReportOrderBy,
  ReportRequest,
  ReportRow,
  ReportScope,
  ReportTimeRange,
  RequestOptions,
  SavedColumn,
  SavedColumnList,
  SdkEndpoint,
  UpdateAvailabilityRequest,
  UpdateAvailabilityResponse,
} from "./client";
export { MCP_TOOLS, MCP_TOOLS_BY_NAME, callMcpTool } from "./mcp";
export type { McpTool } from "./mcp";
