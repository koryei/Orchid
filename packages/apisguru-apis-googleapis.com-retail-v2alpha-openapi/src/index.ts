/**
 * Public entry point for the Vertex AI Search for Retail API (v2alpha) SDK and
 * MCP server.
 */
export { RetailClient, RetailApiError, SDK_ENDPOINTS, buildUrl } from "./client";
export type {
  GaxParams,
  OperationName,
  RequestOptions,
  RetailClientOptions,
  SdkEndpoint,
  WithGax,
} from "./client";
export { MCP_TOOLS, MCP_TOOLS_BY_NAME, callMcpTool } from "./mcp";
export type { McpTool } from "./mcp";
export type { Query, QueryScalar, QueryValue } from "./query";
export type * from "./types";
