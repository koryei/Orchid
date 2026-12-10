export {
  ApiError,
  FlightMostBookedDestinationsClient,
  SDK_ENDPOINTS,
  createClient,
  type AirTraffic,
  type AirTrafficReport,
  type Analytics,
  type ClientOptions,
  type CollectionLinks,
  type CollectionMeta,
  type ErrorPayload,
  type Flights,
  type GetAirTrafficParams,
  type Issue,
  type IssueSource,
  type RetryOptions,
  type SdkEndpoint,
  type SortOrder,
  type Travelers,
} from "./client.js";

export {
  GetAirTrafficInput,
  MCP_TOOLS,
  createGetAirTrafficTool,
  findTool,
  type McpTool,
} from "./mcp.js";
