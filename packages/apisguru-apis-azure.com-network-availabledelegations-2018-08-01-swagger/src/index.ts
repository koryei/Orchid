/**
 * Public entry point for the Azure Network available delegations SDK and MCP server.
 */
export {
  DEFAULT_API_VERSION,
  NetworkApiError,
  NetworkClient,
  SDK_ENDPOINTS,
  buildUrl,
} from "./client";
export type { NetworkClientOptions, RequestOptions, SdkEndpoint } from "./client";
export { MCP_TOOLS, MCP_TOOLS_BY_NAME, callMcpTool } from "./mcp";
export type { McpTool } from "./mcp";
export type * from "./types";
