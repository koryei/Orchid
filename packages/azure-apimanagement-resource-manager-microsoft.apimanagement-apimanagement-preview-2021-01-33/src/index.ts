/**
 * Public entry point for the Azure API Management resource provider SDK and
 * MCP server (`2021-01-01-preview`).
 */
export { ApiManagementClient, ApiManagementError, SDK_ENDPOINTS, API_VERSION, buildUrl } from "./client";
export type { ApiManagementClientOptions, RequestOptions, SdkEndpoint } from "./client";
export { MCP_TOOLS, MCP_TOOLS_BY_NAME, callMcpTool } from "./mcp";
export type { McpTool } from "./mcp";
export type * from "./types";
