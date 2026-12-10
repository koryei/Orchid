/**
 * Public entry point for the PageSpeed Insights v2 SDK and MCP server.
 */
export {
  PagespeedApiError,
  PagespeedClient,
  SDK_ENDPOINTS,
  buildUrl,
} from "./client";
export type {
  CommonQueryParams,
  PagespeedClientOptions,
  PagespeedStrategy,
  RequestOptions,
  RunPagespeedParams,
  SdkEndpoint,
} from "./client";
export type {
  FormattedResults,
  PageSpeedVersion,
  PageStats,
  PagespeedApiFormatArgument,
  PagespeedApiFormatString,
  PagespeedApiImage,
  PagespeedApiRect,
  Result,
  RuleGroup,
  RuleResult,
  RuleResultUrl,
  RuleResultUrlBlock,
} from "./types";
export { MCP_TOOLS, MCP_TOOLS_BY_NAME, callMcpTool } from "./mcp";
export type { McpTool } from "./mcp";
