/**
 * Public entry point for the Azure API Management PolicyFragment SDK and MCP
 * server.
 */
export { PolicyFragmentClient, ApiManagementError, SDK_ENDPOINTS, buildUrl } from "./client";
export type {
  PolicyFragmentClientOptions,
  RequestOptions,
  SdkEndpoint,
  PolicyFragmentContract,
  PolicyFragmentProperties,
  PolicyFragmentCollection,
  ResourceCollection,
  ResourceCollectionValueItem,
  ListOptions,
  ListReferencesOptions,
} from "./client";
export { MCP_TOOLS, MCP_TOOLS_BY_NAME, callMcpTool } from "./mcp";
export type { McpTool } from "./mcp";
