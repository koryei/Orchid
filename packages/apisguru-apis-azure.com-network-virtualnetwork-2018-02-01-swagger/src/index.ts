export {
  VirtualNetworkClient,
  VirtualNetworkApiError,
  SDK_ENDPOINTS,
  DEFAULT_BASE_URL,
  DEFAULT_API_VERSION,
  createClient,
} from "./client";

export type {
  AddressSpace,
  DhcpOptions,
  EndpointSpec,
  ExpandArgs,
  IPAddressAvailabilityResult,
  JsonObject,
  PeeringArgs,
  RequestOptions,
  Resource,
  ResourceGroupArgs,
  ResourceNavigationLink,
  ResourceNavigationLinkFormat,
  SdkEndpoint,
  ServiceEndpointPropertiesFormat,
  Subnet,
  SubnetArgs,
  SubnetListResult,
  SubnetPropertiesFormat,
  SubscriptionArgs,
  TagsObject,
  VirtualNetwork,
  VirtualNetworkArgs,
  VirtualNetworkClientConfig,
  VirtualNetworkListResult,
  VirtualNetworkListUsageResult,
  VirtualNetworkPeering,
  VirtualNetworkPeeringListResult,
  VirtualNetworkPeeringPropertiesFormat,
  VirtualNetworkPropertiesFormat,
  VirtualNetworkUsage,
  VirtualNetworkUsageName,
} from "./client";

export { MCP_TOOLS, callTool, findTool, getSharedClient, listTools } from "./mcp";

export type { McpTool, McpToolContext } from "./mcp";
