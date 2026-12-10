/**
 * Public entry point for the Azure Guest Configuration SDK and MCP server.
 */
export {
  GuestConfigurationClient,
  GuestConfigurationApiError,
  SDK_ENDPOINTS,
  buildUrl,
} from "./client";
export type { GuestConfigurationClientOptions, RequestOptions, SdkEndpoint } from "./client";
export { MCP_TOOLS, MCP_TOOLS_BY_NAME, ComplianceStatusSchema, callMcpTool } from "./mcp";
export type { McpTool } from "./mcp";
export type * from "./types";
