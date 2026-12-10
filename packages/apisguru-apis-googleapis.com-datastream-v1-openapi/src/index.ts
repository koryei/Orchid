/**
 * Public entry point for the Google Cloud Datastream v1 SDK and MCP server.
 */
export { DatastreamClient, DatastreamApiError, SDK_ENDPOINTS, buildUrl, encodeResourceName } from "./client";
export type { DatastreamClientOptions, RequestOptions, SdkEndpoint } from "./client";
export { MCP_TOOLS, MCP_TOOLS_BY_NAME, callMcpTool } from "./mcp";
export type { McpTool } from "./mcp";
export type * from "./types";
