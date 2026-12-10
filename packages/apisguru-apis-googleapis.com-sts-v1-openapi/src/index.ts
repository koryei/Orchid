/**
 * Public entry point of the Security Token Service SDK and MCP server.
 */
export { ApiError, DEFAULT_BASE_URL, SDK_ENDPOINTS, StsClient, createClient } from "./client";
export type {
  AccessBoundary,
  AccessBoundaryRule,
  EndpointSpec,
  ExchangeOauthTokenRequest,
  ExchangeOauthTokenResponse,
  ExchangeTokenRequest,
  ExchangeTokenResponse,
  Expr,
  GlobalQueryParams,
  IntrospectTokenRequest,
  IntrospectTokenResponse,
  Options,
  RequestOptions,
  StsClientConfig,
} from "./client";
export { MCP_TOOLS, callTool, createMcpServer, findTool } from "./mcp";
export type { McpServer, McpTool } from "./mcp";
