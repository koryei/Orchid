/**
 * Public entry point for the Firebase Rules API v1 SDK and MCP server.
 */
export { FirebaseRulesClient, FirebaseRulesError, SDK_ENDPOINTS, buildUrl } from "./client";
export type { FirebaseRulesClientOptions, RequestOptions, SdkEndpoint } from "./client";
export { MCP_TOOLS, MCP_TOOLS_BY_NAME, callMcpTool } from "./mcp";
export type { McpTool } from "./mcp";
export type * from "./types";
