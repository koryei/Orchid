/**
 * Public entry point for the Microsoft Azure Network Service Community SDK
 * and MCP server.
 */
export { AzureServiceCommunityClient, ApiError, SDK_ENDPOINTS, createClient } from "./client";
export type {
  BGPCommunity,
  BgpServiceCommunity,
  BgpServiceCommunityListResult,
  BgpServiceCommunityPropertiesFormat,
  ClientOptions,
  EndpointSpec,
  FetchLike,
  ListBgpServiceCommunitiesParams,
  QueryValue,
  RequestOptions,
} from "./client";
export { MCP_TOOLS, MCP_TOOLS_BY_NAME, callMcpTool } from "./mcp";
export type { McpTool } from "./mcp";
