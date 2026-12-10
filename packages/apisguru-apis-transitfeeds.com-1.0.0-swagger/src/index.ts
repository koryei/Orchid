/**
 * Public entry point for the TransitFeeds API SDK and MCP server.
 */
export {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type ApiErrorResponse,
  type Call,
  type ClientOptions,
  type EndpointSpec,
  type Feed,
  type FeedVersion,
  type FeedVersionIssue,
  type FetchLike,
  type GetFeedVersionsParams,
  type GetFeedVersionsResponse,
  type GetFeedsParams,
  type GetFeedsResponse,
  type GetLatestFeedVersionParams,
  type GetLatestFeedVersionResponse,
  type GetLocationsParams,
  type GetLocationsResponse,
  type Location,
  type PagedResults,
  type QueryValue,
} from "./client";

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
