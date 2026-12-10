/**
 * Public entry point for the Google Smart Device Management API v1 SDK and
 * MCP server.
 */
export {
  SmartDeviceManagementClient,
  SmartDeviceManagementApiError,
  SDK_ENDPOINTS,
  buildUrl,
  toQuery,
} from "./client";
export type {
  SmartDeviceManagementClientOptions,
  RequestOptions,
  SdkEndpoint,
  ListedDevice,
  ListedStructure,
} from "./client";
export { MCP_TOOLS, MCP_TOOLS_BY_NAME, callMcpTool } from "./mcp";
export type { McpTool } from "./mcp";
export type * from "./types";
