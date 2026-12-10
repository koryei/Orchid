/**
 * Public entry point for the Azure API Management Group SDK and MCP server.
 */
export { ApiManagementClient, ApiManagementError, SDK_ENDPOINTS, buildUrl } from "./client";
export type {
  ApiManagementClientOptions,
  ErrorResponseBody,
  GroupCollection,
  GroupContract,
  GroupCreateParameters,
  GroupUpdateParameters,
  ListQuery,
  RequestOptions,
  SdkEndpoint,
  UserCollection,
  UserContract,
} from "./client";
export { MCP_TOOLS, MCP_TOOLS_BY_NAME, callMcpTool } from "./mcp";
export type { McpTool } from "./mcp";
