/**
 * Public entry point for the Azure API Management ApiVersionSet SDK and MCP server.
 */
export {
  ApiVersionSetClient,
  ApiManagementError,
  SDK_ENDPOINTS,
  buildUrl,
} from "./client";
export type { ApiVersionSetClientOptions, ListByServiceOptions, RequestOptions, SdkEndpoint } from "./client";
export { MCP_TOOLS, MCP_TOOLS_BY_NAME, callMcpTool } from "./mcp";
export type { McpTool } from "./mcp";
export type * from "./types";
export { API_VERSION } from "./types";
