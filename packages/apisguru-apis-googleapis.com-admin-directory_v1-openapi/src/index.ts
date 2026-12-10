/**
 * Public entry point for the Google Admin SDK Directory API v1 SDK and MCP server.
 */
export { DirectoryClient, DirectoryApiError, SDK_ENDPOINTS, buildUrl } from "./client";
export type {
  DirectoryClientOptions,
  PathParams,
  QueryParams,
  QueryValue,
  RequestOptions,
  SdkEndpoint,
} from "./client";
export { MCP_TOOLS, MCP_TOOLS_BY_NAME, callMcpTool } from "./mcp";
export type { McpTool } from "./mcp";
export type * from "./types";
