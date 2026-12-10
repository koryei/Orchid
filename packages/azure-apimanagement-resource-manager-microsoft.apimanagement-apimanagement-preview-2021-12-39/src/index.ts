/**
 * Public entry point for the Azure API Management ApiVersionSet SDK and MCP server.
 */
export {
  ApiVersionSetClient,
  ApiManagementError,
  SDK_ENDPOINTS,
  VERSION_SET_PATH,
  VERSION_SETS_PATH,
  buildUrl,
  readETag,
} from "./client";
export type {
  ApiVersionSetClientOptions,
  EmptyResult,
  EntityResult,
  RequestOptions,
  SdkEndpoint,
  VersionSetPath,
} from "./client";
export { MCP_TOOLS, MCP_TOOLS_BY_NAME, callMcpTool } from "./mcp";
export type { McpTool } from "./mcp";
export type * from "./types";
