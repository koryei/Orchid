/**
 * Public entry point for the Google Cloud Advisory Notifications API v1 SDK
 * and MCP server.
 */
export { AdvisoryNotificationsClient, AdvisoryNotificationsApiError, SDK_ENDPOINTS, buildUrl } from "./client";
export type { AdvisoryNotificationsClientOptions, RequestOptions, SdkEndpoint } from "./client";
export { MCP_TOOLS, MCP_TOOLS_BY_NAME, callMcpTool } from "./mcp";
export type { McpTool } from "./mcp";
export type * from "./types";
