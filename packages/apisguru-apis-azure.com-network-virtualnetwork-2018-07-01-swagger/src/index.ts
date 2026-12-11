/**
 * Zero-dependency TypeScript SDK entry point for the Azure Virtual Network API
 * (`apisguru-apis-azure.com-network-virtualnetwork-2018-07-01-swagger`).
 */

export {
  ApiError,
  type AddressSpace,
  type ClientOptions,
  type DhcpOptions,
  type ExpandOptions,
  type FetchLike,
  type IPAddressAvailabilityResult,
  type QueryValue,
  type RequestOptions,
  type ResourceNavigationLink,
  type ResourceNavigationLinkFormat,
  type ServiceEndpointPolicy,
  type ServiceEndpointPolicyDefinition,
  type ServiceEndpointPolicyDefinitionPropertiesFormat,
  type ServiceEndpointPolicyPropertiesFormat,
  type ServiceEndpointPropertiesFormat,
  type SubResource,
  type Subnet,
  type SubnetListResult,
  type SubnetPropertiesFormat,
  type TagsObject,
  type VirtualNetwork,
  type VirtualNetworkListResult,
  type VirtualNetworkListUsageResult,
  type VirtualNetworkPeering,
  type VirtualNetworkPeeringListResult,
  type VirtualNetworkPeeringPropertiesFormat,
  type VirtualNetworkPeeringState,
  type VirtualNetworkPropertiesFormat,
  type VirtualNetworkUsage,
  type VirtualNetworkUsageName,
} from "./types.js";

export { SDK_ENDPOINTS, type EndpointSpec } from "./client.js";

export { VirtualNetworkClient, createClient } from "./client-core.js";

export {
  MAX_BODY_BYTES,
  MAX_BODY_DEPTH,
  MAX_PARAM_LENGTH,
  MAX_URL_LENGTH,
  assertNoPrototypePollution,
  assertSafePath,
  assertSafeQueryKey,
  assertSafeQueryValue,
  normalizeToken,
  redactSecret,
  sanitizeHeaderValue,
  serializeBody,
} from "./security.js";

export {
  MCP_SERVER,
  MCP_TOOLS,
  createMcpServer,
  createMcpTools,
  type McpServer,
  type McpTextContent,
  type McpTool,
  type McpToolResult,
} from "./mcp.js";
