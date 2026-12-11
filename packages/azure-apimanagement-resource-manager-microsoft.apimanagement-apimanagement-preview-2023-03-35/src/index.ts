/**
 * Public entry point for the Azure API Management tenant access SDK and MCP server.
 */
export { ApiManagementError, SDK_ENDPOINTS, TenantAccessClient, buildUrl } from "./client";
export type {
  AccessInformationCollection,
  AccessInformationContract,
  AccessInformationCreateParameters,
  AccessInformationProperties,
  AccessInformationSecretsContract,
  AccessInformationUpdateParameters,
  DeployConfigurationParameters,
  ErrorResponse,
  OperationResultContract,
  RequestOptions,
  SaveConfigurationParameter,
  SdkEndpoint,
  TenantAccessClientOptions,
  TenantConfigurationSyncStateContract,
  TenantResourcePath,
} from "./client";
export { MCP_TOOLS, MCP_TOOLS_BY_NAME, callMcpTool } from "./mcp";
export type { McpTool } from "./mcp";
