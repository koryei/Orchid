/**
 * Public entry point for the Vimeo API v3.4 SDK and MCP server.
 */
export { VimeoClient, VimeoApiError, SDK_ENDPOINTS, buildUrl, coalescedTokenProvider } from "./client";
export type { VimeoClientOptions, SdkEndpoint } from "./client";
export { MCP_TOOLS, MCP_TOOLS_BY_NAME, callMcpTool, pathTemplateParams } from "./mcp";
export type { McpTool } from "./mcp";
export { ENDPOINT_TABLE } from "./endpoints";
export { ENDPOINT_TABLE_2 } from "./endpoints2";
export {
  assertSafeHeader,
  assertSafeJson,
  assertSafeKey,
  assertSafePathSegment,
  isSafeKey,
  redactError,
  redactSecrets,
  safePathSegment,
  sanitizeQuery,
  singleFlight,
} from "./security";
export type { Body, OperationInfo, PathParams, PathValue, Query, QueryValue, RequestOptions } from "./types";
