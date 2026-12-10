/**
 * Public entry point for the Google Application Integration API v1 SDK and
 * semantic MCP server.
 */
export {
  IntegrationsClient,
  IntegrationsApiError,
  SDK_ENDPOINTS,
  buildUrl,
} from "./client";
export type {
  IntegrationsClientOptions,
  JsonObject,
  JsonValue,
  QueryValue,
  RequestOptions,
  SdkEndpoint,
} from "./client";
export { MCP_TOOLS, MCP_TOOLS_BY_NAME, callMcpTool } from "./mcp";
export type { McpTool } from "./mcp";
