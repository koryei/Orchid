/**
 * Public entry point for the Google Analytics Hub API v1 SDK and MCP server.
 */
export { AnalyticsHubClient, AnalyticsHubError, SDK_ENDPOINTS, buildUrl, encodeResourcePath } from "./client";
export type {
  AnalyticsHubClientOptions,
  CallOptions,
  CommonQueryParams,
  PageParams,
  QueryParams,
  SdkEndpoint,
} from "./client";
export { MCP_TOOLS, MCP_TOOLS_BY_NAME, callMcpTool } from "./mcp";
export type { McpTool } from "./mcp";
export type * from "./types";
