/**
 * Public entry point for the Azure API Management Gateway SDK and MCP server.
 */
export {
  GatewayClient,
  GatewayApiError,
  SDK_ENDPOINTS,
  buildUrl,
} from "./client";
export type { EntityTag, GatewayClientOptions, RequestOptions, SdkEndpoint } from "./client";
export { MCP_TOOLS, MCP_TOOLS_BY_NAME, callMcpTool } from "./mcp";
export type { McpTool } from "./mcp";
export type * from "./types";
