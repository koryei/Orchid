/**
 * Public entry point for the Vercel API SDK and MCP server.
 */
export {
  VercelClient,
  VercelApiError,
  ENDPOINTS,
  SDK_ENDPOINTS,
  buildUrl,
  pathParamsOf,
  queryParamsOf,
} from "./client";
export type { VercelClientOptions, RequestOptions, SdkEndpoint, EndpointTuple } from "./client";
export { MCP_TOOLS, MCP_TOOLS_BY_NAME, callMcpTool } from "./mcp";
export type { McpToolDefinition } from "./mcp";
