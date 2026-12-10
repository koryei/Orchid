/**
 * Public entry point for the Azure Network (virtualNetworks 2019-02-01) SDK
 * and semantic MCP server.
 */
export { AzureNetworkClient, AzureApiError, SDK_ENDPOINTS, buildUrl } from "./client";
export type { AzureNetworkClientOptions, CallOptions, RequestOptions, SdkEndpoint } from "./client";
export { MCP_TOOLS, MCP_TOOLS_BY_NAME, callMcpTool } from "./mcp";
export type { McpTool } from "./mcp";
export type * from "./types";
