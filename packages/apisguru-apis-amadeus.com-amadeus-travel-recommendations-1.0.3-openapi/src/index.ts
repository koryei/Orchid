export {
  ApiError,
  SDK_ENDPOINTS,
  TravelRecommendationsClient,
  createClient,
  type ClientOptions,
  type ErrorPayload,
  type GeoCode,
  type GetRecommendedLocationsParams,
  type Issue,
  type IssueSource,
  type Links,
  type Meta,
  type RecommendedLocation,
  type RecommendedLocationsResponse,
  type RetryOptions,
  type SdkEndpoint,
} from "./client.js";

export {
  GetRecommendedLocationsInput,
  MCP_TOOLS,
  createGetRecommendedLocationsTool,
  findTool,
  type McpTool,
} from "./mcp.js";
