/**
 * Public entry point for the PageSpeed Insights SDK and MCP server.
 */
export {
  ApiError,
  DEFAULT_BASE_URL,
  SDK_ENDPOINTS,
  PageSpeedClient,
  createClient,
  type ClientOptions,
  type FormatArgument,
  type FormattedResults,
  type FormattedText,
  type PageSpeedVersion,
  type PageStats,
  type Result,
  type RetryOptions,
  type RuleResult,
  type RunPageSpeedQuery,
  type Screenshot,
  type SdkEndpoint,
  type Strategy,
  type UrlBlock,
  type UrlBlockEntry,
  type UrlDetail,
} from "./client.js";

export {
  MCP_TOOLS,
  createMcpServer,
  createTools,
  findTool,
  runPageSpeedInput,
  type McpServer,
  type McpTool,
  type RunPageSpeedInput,
} from "./mcp.js";
