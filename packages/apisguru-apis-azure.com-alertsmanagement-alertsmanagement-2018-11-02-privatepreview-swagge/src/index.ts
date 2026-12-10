/**
 * Public entry point for the Azure Alerts Management SDK and MCP server.
 */
export {
  AlertsManagementClient,
  AlertsManagementApiError,
  SDK_ENDPOINTS,
  buildUrl,
} from "./client";
export type {
  AlertsManagementClientOptions,
  Json,
  JsonObject,
  PathParams,
  QueryParams,
  RequestOptions,
  SdkEndpoint,
} from "./client";
export { MCP_TOOLS, MCP_TOOLS_BY_NAME, callMcpTool } from "./mcp";
export type { McpTool } from "./mcp";
