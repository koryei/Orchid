/**
 * Public entry point for the Groundwater Wells, Aquifers and Registry SDK and
 * MCP server.
 */
export { ApiError, GwellsClient, SDK_ENDPOINTS, buildUrl, createClient } from "./client.js";

export type {
  AquiferBasic,
  AquiferCode,
  AquiferQuery,
  AquiferSummary,
  CityList,
  ClientConfig,
  DrillerQuery,
  EndpointSpec,
  FetchLike,
  FileEntry,
  FileList,
  HttpMethod,
  Json,
  OrderingQuery,
  Organization,
  PageQuery,
  Paginated,
  PathParams,
  PersonName,
  PersonSummary,
  QueryValue,
  RequestOptions,
  SearchQuery,
  Survey,
  WellDetail,
  WellSummary,
  WellTagQuery,
  WellTagSearch,
} from "./client.js";

export { MCP_TOOLS, callTool, createToolContext, listTools } from "./mcp.js";

export type { McpTool, McpToolContext } from "./mcp.js";
