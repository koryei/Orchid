/**
 * Public entry point for the UK Parliament Treaties API v1 SDK and MCP server.
 */
export { TreatiesClient, TreatiesApiError, SDK_ENDPOINTS, buildUrl } from "./client";
export type { TreatiesClientOptions, RequestOptions, SdkEndpoint } from "./client";
export { MCP_TOOLS, MCP_TOOLS_BY_NAME, callMcpTool } from "./mcp";
export type { McpTool } from "./mcp";
export type * from "./types";
