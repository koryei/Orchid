/**
 * Public entry point for the Azure Authorization Provider Operations SDK and
 * MCP server.
 */
export {
  API_VERSION,
  AuthorizationApiError,
  AuthorizationProviderOperationsClient,
  SDK_ENDPOINTS,
  buildUrl,
} from "./client";
export type {
  AuthorizationProviderOperationsClientOptions,
  ProviderOperation,
  ProviderOperationsMetadata,
  ProviderOperationsMetadataListResult,
  ProviderOperationsQuery,
  RequestOptions,
  ResourceType,
  SdkEndpoint,
} from "./client";
export { MCP_TOOLS, MCP_TOOLS_BY_NAME, callMcpTool } from "./mcp";
export type { McpTool } from "./mcp";
