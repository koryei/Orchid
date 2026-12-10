/**
 * Public entry point for the Mastodon SDK + semantic MCP server package.
 */
export {
  MastodonClient,
  MastodonApiError,
  SDK_ENDPOINTS,
  SDK_METHODS,
  buildQuery,
  createMastodonClient,
  withPath,
} from "./client";

export type {
  MastodonClientConfig,
  QueryParams,
  QueryValue,
  RequestOptions,
  SDKEndpoint,
  SDKErrorBody,
} from "./client";

export {
  MCP_SERVER_INFO,
  MCP_TOOLS,
  MCP_TOOL_NAMES,
  callMcpTool,
  createMastodonMcpTools,
  findMcpTool,
} from "./mcp";

export type { McpTool, McpToolResult } from "./mcp";
