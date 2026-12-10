export {
  FlightPriceAnalysisClient,
  FlightPriceAnalysisApiError,
  SDK_ENDPOINTS,
  DEFAULT_BASE_URL,
  AMADEUS_JSON,
  createClient,
} from "./client";

export type {
  EndpointSpec,
  ErrorDefinition,
  ErrorResponse,
  FlightPriceAnalysisClientConfig,
  ItineraryPriceMetric,
  ItineraryPriceMetricsParams,
  ItineraryPriceMetricsResponse,
  JsonObject,
  Links,
  Location,
  Meta,
  PriceMetric,
  QuartileRanking,
  RequestOptions,
  SdkEndpoint,
  TransportType,
  Warning,
  WarningSource,
} from "./client";

export { MCP_TOOLS, callTool, findTool, getSharedClient, listTools } from "./mcp";

export type { McpTool, McpToolContext } from "./mcp";
