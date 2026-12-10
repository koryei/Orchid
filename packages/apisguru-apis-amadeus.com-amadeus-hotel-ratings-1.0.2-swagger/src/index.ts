/**
 * Public entry point of the Amadeus Hotel Ratings SDK and MCP server.
 *
 * @example
 * import { createClient, MCP_SERVER } from "./index";
 * const client = createClient({ accessToken: token });
 * const sentiments = await client.getSentimentsByHotelIds({ hotelIds: ["TELONMFS"] });
 */
export {
  ApiError,
  HotelRatingsClient,
  SDK_ENDPOINTS,
  createClient,
  joinIds,
} from "./client";

export type {
  Call,
  ClientOptions,
  CollectionLinks,
  CollectionMeta,
  EndpointParam,
  EndpointSpec,
  ErrorSource,
  ApiErrorBody,
  ApiErrorEntry,
  FetchLike,
  HotelSentiment,
  QueryValue,
  RequestOptions,
  Score,
  SentimentsQuery,
  SuccessSentiments,
  Warning,
} from "./client";

export {
  MCP_SERVER,
  MCP_TOOLS,
  createMcpServer,
  createMcpTools,
} from "./mcp";

export type {
  McpServer,
  McpTextContent,
  McpTool,
  McpToolResult,
} from "./mcp";
