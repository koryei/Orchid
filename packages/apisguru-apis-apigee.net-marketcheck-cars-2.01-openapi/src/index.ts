export { ApiError, OrchidClient, SDK_ENDPOINTS, createClient } from "./client";

export type {
  AutoCompleteParams,
  AutoCompleteResponse,
  Build,
  CRMResponse,
  CacheImageResponse,
  CarRankResponse,
  CarSearchParams,
  ClientOptions,
  DailyStats,
  Dealer,
  DealerSearchParams,
  DealersResponse,
  EndpointSpec,
  FareValue,
  FetchLike,
  HistoricalListing,
  HistoryParams,
  JsonObject,
  Listing,
  ListingExtraAttributes,
  ListingMedia,
  ListingParams,
  Mds,
  NeoVIN,
  OperationRequest,
  PopularCars,
  PricePrediction,
  QueryParams,
  QueryValue,
  RequestOptions,
  Sales,
  SearchResponse,
  UkCarSearchParams,
  UkSearchResponse,
} from "./client";

export type { EndpointSpec as OperationSpec, OperationId } from "./endpoints";

export { withOAuth, type OAuthOptions, type TokenSource } from "./oauth";

export {
  assertRelativePath,
  assertSafePathParam,
  pinnedUrl,
  safeRecord,
  sanitizeHeaderName,
  sanitizeHeaderValue,
  sanitizeJson,
} from "./security";

export { boundedString, safeSegment, safeText, stripPoison } from "./strict-object";

export {
  MCP_SERVER,
  MCP_TOOLS,
  createMcpServer,
  createMcpTools,
  type McpServer,
  type McpTextContent,
  type McpTool,
  type McpToolResult,
} from "./mcp";
