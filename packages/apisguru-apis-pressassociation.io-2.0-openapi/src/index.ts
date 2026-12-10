/**
 * Public entry point for the Press Association TV API v2 SDK and MCP server.
 */
export {
  TvClient,
  TvApiError,
  SDK_ENDPOINTS,
  buildUrl,
} from "./client";
export type { TvClientOptions, RequestOptions, SdkEndpoint, QueryValue } from "./client";
export { MCP_TOOLS, MCP_TOOLS_BY_NAME, callMcpTool } from "./mcp";
export type { McpTool } from "./mcp";
