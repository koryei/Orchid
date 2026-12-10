/**
 * Public entry point for the API Management OpenID Connect Provider SDK and
 * MCP server.
 */
export {
  API_VERSION,
  ApiManagementError,
  DEFAULT_BASE_URL,
  OpenIdConnectProviderClient,
  SDK_ENDPOINTS,
  buildUrl,
} from "./client";
export type {
  EntityTagResponse,
  ListByServiceOptions,
  OpenIdConnectProviderClientOptions,
  RequestOptions,
  SdkEndpoint,
} from "./client";
export { MCP_TOOLS, MCP_TOOLS_BY_NAME, callMcpTool } from "./mcp";
export type { McpTool } from "./mcp";
export type * from "./types";
