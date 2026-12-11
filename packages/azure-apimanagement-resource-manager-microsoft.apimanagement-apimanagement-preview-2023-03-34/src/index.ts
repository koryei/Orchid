/**
 * Public surface of the Azure API Management Gateway SDK and MCP server.
 */
export {
  ApiManagementClient,
  ApiManagementError,
  SDK_ENDPOINTS,
  buildUrl,
} from "./client";

export type {
  ApiManagementClientOptions,
  ApiContract,
  AssociationContract,
  GatewayCertificateAuthorityContract,
  GatewayCollection,
  GatewayContract,
  GatewayDebugCredentialsContract,
  GatewayHostnameConfigurationContract,
  GatewayKeyRegenerationRequestContract,
  GatewayKeysContract,
  GatewayListDebugCredentialsContract,
  GatewayListTraceContract,
  GatewayTokenContract,
  GatewayTokenRequestContract,
  GatewayTraceContract,
  ListQuery,
  RequestOptions,
  SdkEndpoint,
} from "./client";

export { MCP_TOOLS, MCP_TOOLS_BY_NAME, callMcpTool } from "./mcp";
export type { McpTool } from "./mcp";
