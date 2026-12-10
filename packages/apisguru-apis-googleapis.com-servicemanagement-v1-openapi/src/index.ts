/**
 * Public entry point for the Google Service Management API v1 SDK and MCP server.
 */
export {
  ServiceManagementClient,
  ServiceManagementError,
  SDK_ENDPOINTS,
  buildUrl,
} from "./client";
export type {
  GetConfigViewParams,
  GetServiceConfigParams,
  ListOperationsParams,
  ListServiceConfigsParams,
  ListServiceRolloutsParams,
  ListServicesParams,
  QueryParams,
  RequestOptions,
  SdkEndpoint,
  ServiceManagementClientOptions,
} from "./client";
export { MCP_TOOLS, MCP_TOOLS_BY_NAME, callMcpTool } from "./mcp";
export type { McpTool } from "./mcp";
export type * from "./types";
