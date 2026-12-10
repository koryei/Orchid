export {
  MediaPackageClient,
  MediaPackageApiError,
  DEFAULT_BASE_URL,
  DEFAULT_REGION,
  SDK_ENDPOINTS,
  createClient,
} from "./client";

export { appendQuery, encodePathParam, fillPath, resolveSameOrigin, splitTemplate } from "./url";

export type { QueryParams, QueryValue, TemplateParts } from "./url";

export type {
  Channel,
  ChannelGroup,
  ChannelGroupListConfiguration,
  ChannelListConfiguration,
  ContainerType,
  EndpointSpec,
  GetChannelPolicyResponse,
  GetOriginEndpointPolicyResponse,
  HlsManifestConfiguration,
  IngestEndpoint,
  JsonObject,
  ListChannelGroupsResponse,
  ListChannelsResponse,
  ListOriginEndpointsResponse,
  ListTagsForResourceResponse,
  MediaPackageClientConfig,
  OriginEndpoint,
  OriginEndpointListConfiguration,
  Pagination,
  RequestOptions,
  ResourceArn,
  ResourceName,
  SdkEndpoint,
  TagMap,
  Timestamp,
  Token,
} from "./client";

export { MCP_TOOLS, callTool, findTool, getSharedClient, listTools } from "./mcp";

export type { McpTool } from "./mcp";
