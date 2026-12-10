/**
 * Public entry point for the Google Play Game Services Publishing API
 * `v1configuration` SDK and MCP server.
 */
export { GamesConfigurationClient, GamesConfigurationApiError, SDK_ENDPOINTS, buildUrl } from "./client";
export type { GamesConfigurationClientOptions, RequestOptions, SdkEndpoint } from "./client";
export { MCP_TOOLS, MCP_TOOLS_BY_NAME, callMcpTool } from "./mcp";
export type { McpTool } from "./mcp";
export type * from "./types";
