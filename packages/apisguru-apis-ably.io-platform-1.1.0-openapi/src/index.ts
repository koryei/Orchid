/**
 * Public entry point for the Ably Platform SDK and MCP server.
 */
export {
  AblyPlatformClient,
  ApiError,
  SDK_ENDPOINTS,
  buildUrl,
  createClient,
} from "./client.js";

export type {
  ChannelDetails,
  ChannelListQuery,
  ChannelStatus,
  ChannelSubscriptionRequest,
  ClientConfig,
  DeviceDetails,
  DeviceQuery,
  EndpointSpec,
  ErrorResponse,
  Extras,
  FetchLike,
  HistoryQuery,
  HttpMethod,
  Json,
  Message,
  MessagePublishResponse,
  Occupancy,
  PresenceAction,
  PresenceMessage,
  PresenceQuery,
  Push,
  PushPublishRequest,
  PushSubscriptionQuery,
  QueryParams,
  QueryValue,
  Recipient,
  RequestOptions,
  ResponseFormat,
  SignedTokenRequest,
  StatsQuery,
  StatsResponse,
  TokenDetails,
  TokenRequest,
} from "./client.js";

export {
  MCP_TOOLS,
  callTool,
  createToolContext,
  listTools,
} from "./mcp.js";

export type { McpTool, McpToolContext } from "./mcp.js";
