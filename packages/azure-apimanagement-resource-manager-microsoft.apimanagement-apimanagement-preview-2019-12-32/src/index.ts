/**
 * Public entry point for the Azure API Management NamedValue SDK and MCP server.
 */
export { ApiManagementClient, ApiManagementError, SDK_ENDPOINTS, buildUrl } from "./client";
export type {
  ApiManagementClientOptions,
  ListNamedValuesOptions,
  NamedValueResult,
  NamedValueScope,
  RequestOptions,
  SdkEndpoint,
} from "./client";
export { MCP_TOOLS, MCP_TOOLS_BY_NAME, callMcpTool } from "./mcp";
export type { McpTool } from "./mcp";
export type * from "./types";
