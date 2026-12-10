/**
 * Public entry point for the Azure API Management identity provider SDK and
 * MCP server.
 */
export { ApiManagementClient, ApiManagementError, SDK_ENDPOINTS, buildUrl } from "./client";
export type { ApiManagementClientOptions, RequestOptions, SdkEndpoint, ServiceScope } from "./client";
export { MCP_TOOLS, MCP_TOOLS_BY_NAME, callMcpTool } from "./mcp";
export type { McpTool } from "./mcp";
export type * from "./types";
