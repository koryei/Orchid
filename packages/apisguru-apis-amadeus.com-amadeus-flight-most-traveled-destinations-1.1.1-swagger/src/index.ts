export {
  ApiError,
  FlightMostTraveledDestinationsClient,
  SDK_ENDPOINTS,
  createClient,
  type AirTraffic,
  type AirTrafficCollection,
  type AirTrafficSort,
  type Analytics,
  type ClientOptions,
  type CollectionLinks,
  type CollectionMeta,
  type ErrorPayload,
  type GetAirTrafficParams,
  type Issue,
  type IssueSource,
  type RetryOptions,
  type Score,
  type SdkEndpoint,
} from "./client.js";

export {
  GetAirTrafficInput,
  MCP_TOOLS,
  createGetAirTrafficTool,
  findTool,
  type McpTool,
} from "./mcp.js";
