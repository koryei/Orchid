/**
 * Public entry point for the ConfigCat Public Management API v1 SDK and MCP server.
 */
export {
  ConfigCatClient,
  ConfigCatApiError,
  SDK_ENDPOINTS,
  ENDPOINT_PARAMS,
  buildUrl,
} from "./client";
export type {
  ConfigCatClientOptions,
  EndpointParam,
  RequestOptions,
  SdkEndpoint,
} from "./client";
export { MCP_TOOLS, MCP_TOOLS_BY_NAME, callMcpTool } from "./mcp";
export type { BodyKind, McpTool, ToolSpec } from "./mcp";
