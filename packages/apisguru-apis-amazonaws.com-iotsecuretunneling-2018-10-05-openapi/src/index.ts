export {
  IotSecureTunnelingClient,
  IotSecureTunnelingApiError,
  DEFAULT_BASE_URL,
  DEFAULT_REGION,
  SDK_ENDPOINTS,
  SERVICE_TARGET,
  createClient,
} from "./client";

export { appendQuery, resolveSameOrigin } from "./url";

export type {
  ClientMode,
  CloseTunnelRequest,
  CloseTunnelResponse,
  ConnectionState,
  ConnectionStatus,
  DateType,
  DescribeTunnelRequest,
  DescribeTunnelResponse,
  Description,
  DestinationConfig,
  EndpointSpec,
  IotSecureTunnelingClientConfig,
  JsonObject,
  ListTagsForResourceRequest,
  ListTagsForResourceResponse,
  ListTunnelsRequest,
  ListTunnelsResponse,
  MaxResults,
  NextToken,
  OpenTunnelRequest,
  OpenTunnelResponse,
  RequestOptions,
  RotateTunnelAccessTokenRequest,
  RotateTunnelAccessTokenResponse,
  SdkEndpoint,
  Service,
  Tag,
  TagResourceRequest,
  TagResourceResponse,
  ThingName,
  TimeoutConfig,
  Tunnel,
  TunnelArn,
  TunnelId,
  TunnelStatus,
  TunnelSummary,
  UntagResourceRequest,
  UntagResourceResponse,
} from "./client";

export { MCP_TOOLS, callTool, findTool, getSharedClient, listTools } from "./mcp";

export type { McpTool, McpToolContext } from "./mcp";
