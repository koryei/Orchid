/**
 * Public entry point for the Firebase Dynamic Links SDK and MCP server.
 */
export {
  ApiError,
  FirebaseDynamicLinksClient,
  SDK_ENDPOINTS,
  buildUrl,
  commonQuery,
  createClient,
} from "./client.js";

export type {
  AnalyticsInfo,
  AndroidInfo,
  ClientConfig,
  CommonParams,
  CreateManagedShortLinkRequest,
  CreateManagedShortLinkResponse,
  CreateShortDynamicLinkRequest,
  CreateShortDynamicLinkResponse,
  DesktopInfo,
  DeviceInfo,
  DynamicLinkEventStat,
  DynamicLinkInfo,
  DynamicLinkStats,
  DynamicLinkWarning,
  EndpointSpec,
  FetchLike,
  GetIosPostInstallAttributionRequest,
  GetIosPostInstallAttributionResponse,
  GetIosReopenAttributionRequest,
  GetIosReopenAttributionResponse,
  GooglePlayAnalytics,
  HttpMethod,
  IosInfo,
  ITunesConnectAnalytics,
  Json,
  LinkStatsQuery,
  ManagedShortLink,
  NavigationInfo,
  QueryParams,
  QueryValue,
  RequestOptions,
  SocialMetaTagInfo,
  Suffix,
  SuffixOption,
  WarningCode,
} from "./client.js";

export { MCP_TOOLS, callTool, createToolContext, listTools } from "./mcp.js";

export type { McpTool, McpToolContext } from "./mcp.js";
