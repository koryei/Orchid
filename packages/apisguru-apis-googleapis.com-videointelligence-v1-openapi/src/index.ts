/**
 * Public entry point for the Google Cloud Video Intelligence API v1 SDK and
 * semantic MCP server.
 */
export { VideoIntelligenceClient, VideoIntelligenceError, SDK_ENDPOINTS, buildUrl } from "./client";
export type { RequestOptions, SdkEndpoint, VideoIntelligenceClientOptions } from "./client";
export { MCP_TOOLS, MCP_TOOLS_BY_NAME, callMcpTool } from "./mcp";
export type { McpTool } from "./mcp";
export type * from "./types";
