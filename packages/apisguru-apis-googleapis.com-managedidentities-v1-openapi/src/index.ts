/**
 * Public entry point for the Managed Service for Microsoft Active Directory API v1
 * SDK and MCP server.
 */
export { ManagedIdentitiesClient, ManagedIdentitiesApiError, SDK_ENDPOINTS, buildUrl } from "./client";
export type {
  ListParams,
  ManagedIdentitiesClientOptions,
  RequestOptions,
  SdkEndpoint,
  SystemParams,
} from "./client";
export { MCP_TOOLS, MCP_TOOLS_BY_NAME, callMcpTool } from "./mcp";
export type { McpTool } from "./mcp";
export type * from "./types";
