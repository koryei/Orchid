/**
 * Public entry point for the Azure Network available-delegations SDK and MCP server.
 */
export {
  NetworkAvailableDelegationsClient,
  NetworkApiError,
  SDK_ENDPOINTS,
  buildUrl,
} from "./client";
export type { ClientOptions, RequestOptions, SdkEndpoint } from "./client";
export { MCP_TOOLS, MCP_TOOLS_BY_NAME, callMcpTool } from "./mcp";
export type { McpTool } from "./mcp";
export type * from "./types";
