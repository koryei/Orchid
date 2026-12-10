/**
 * Public entry point for the AdMob API v1 SDK and MCP server.
 */
export {
  AdmobClient,
  AdmobApiError,
  SDK_ENDPOINTS,
  DEFAULT_BASE_URL,
  buildQuery,
  buildUrl,
  fillPath,
} from "./client";
export type { AdmobClientOptions, GoogleQuery, PageQuery, RequestOptions, SdkEndpoint } from "./client";
export { MCP_TOOLS, MCP_TOOLS_BY_NAME, callMcpTool } from "./mcp";
export type { McpTool } from "./mcp";
export type * from "./types";
