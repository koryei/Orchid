/**
 * Public entry point for the Azure API Management Groups SDK and MCP server.
 */
export {
  ApiManagementGroupsClient,
  ApiManagementError,
  buildUrl,
  isApiErrorBody,
} from "./client";
export { SDK_ENDPOINTS, SDK_ENDPOINTS_BY_KEY } from "./endpoints";
export type { SdkEndpoint } from "./endpoints";
export type { ApiManagementGroupsClientOptions, RequestOptions } from "./client";
export { MCP_TOOLS, MCP_TOOLS_BY_NAME, callMcpTool } from "./mcp";
export type { McpTool } from "./mcp";
export type * from "./types";
