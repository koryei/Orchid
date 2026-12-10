/**
 * Public entry point for the Vimeo API v3.4 SDK and MCP server.
 */
export { VimeoClient, VimeoApiError, SDK_ENDPOINTS, buildUrl } from "./client";
export type { VimeoClientOptions, SdkEndpoint } from "./client";
export { MCP_TOOLS, MCP_TOOLS_BY_NAME, callMcpTool, pathTemplateParams } from "./mcp";
export type { McpTool } from "./mcp";
export type { Body, OperationInfo, PathParams, PathValue, Query, QueryValue, RequestOptions } from "./types";
