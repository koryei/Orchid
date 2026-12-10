/**
 * Public entry point for the Xero OAuth 2 Identity Service SDK and MCP server.
 */
export { XeroIdentityClient, XeroIdentityError, SDK_ENDPOINTS, buildUrl } from "./client";
export type { XeroIdentityClientOptions, RequestOptions, SdkEndpoint } from "./client";
export { MCP_TOOLS, MCP_TOOLS_BY_NAME, callMcpTool } from "./mcp";
export type { McpTool } from "./mcp";
export type { AccessToken, Connection, RefreshToken } from "./types";
