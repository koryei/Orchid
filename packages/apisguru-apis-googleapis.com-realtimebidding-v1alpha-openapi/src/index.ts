/**
 * Public entry point for the Google Real-time Bidding API (v1alpha) SDK and
 * semantic MCP server.
 */
export { RealtimeBiddingClient, RealtimeBiddingApiError, SDK_ENDPOINTS, buildUrl } from "./client";
export type {
  CommonQuery,
  ListBiddingFunctionsParams,
  RealtimeBiddingClientOptions,
  RequestOptions,
  SdkEndpoint,
} from "./client";
export { MCP_TOOLS, MCP_TOOLS_BY_NAME, callMcpTool } from "./mcp";
export type { McpTool } from "./mcp";
export type * from "./types";
