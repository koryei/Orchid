/**
 * Public entry point for the Binary Authorization SDK and MCP server.
 */
export {
  BinaryAuthorizationClient,
  BinaryAuthorizationApiError,
  SDK_ENDPOINTS,
  buildUrl,
  expandPath,
} from "./client";
export type {
  BinaryAuthorizationClientOptions,
  PathParams,
  QueryParams,
  RequestOptions,
  SdkEndpoint,
} from "./client";
export { encodeSegment } from "./segment";
export { MCP_TOOLS, MCP_TOOLS_BY_NAME, callMcpTool } from "./mcp";
export type { McpTool } from "./mcp";
export type * from "./types";
