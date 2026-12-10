export {
  AMZ_DATE_HEADER,
  DEFAULT_BASE_URL,
  DEFAULT_REGION,
  PersonalizeEventsApiError,
  PersonalizeEventsClient,
  SDK_ENDPOINTS,
  createClient,
  resolveSameOrigin,
  sanitizeHeaderValue,
} from "./client";

export type {
  AmzHeaders,
  Arn,
  Date,
  EndpointSpec,
  Event,
  EventAttributionSource,
  EventList,
  FloatType,
  Impression,
  Item,
  ItemId,
  ItemList,
  JsonObject,
  MetricAttribution,
  PersonalizeEventsClientConfig,
  PutEventsRequest,
  PutItemsRequest,
  PutUsersRequest,
  RecommendationId,
  RequestOptions,
  SdkEndpoint,
  StringType,
  User,
  UserId,
  UserList,
} from "./client";

export { MCP_TOOLS, callTool, findTool, getSharedClient, listTools } from "./mcp";

export type { McpTool } from "./mcp";
