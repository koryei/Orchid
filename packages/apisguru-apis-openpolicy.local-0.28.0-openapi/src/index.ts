/**
 * Public entry point for the OPA REST API SDK and MCP server.
 */
export { OpaClient, OpaApiError, SDK_ENDPOINTS, buildUrl, encodePath } from "./client";
export type { OpaClientOptions, SdkEndpoint } from "./client";
export { MCP_TOOLS, MCP_TOOLS_BY_NAME, callMcpTool } from "./mcp";
export type { McpTool } from "./mcp";
export type * from "./types";
