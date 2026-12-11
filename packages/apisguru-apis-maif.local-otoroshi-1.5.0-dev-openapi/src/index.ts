/**
 * Public entry point of the Otoroshi Admin API SDK and MCP server.
 */
export {
  OtoroshiClient,
  OtoroshiApiError,
  SecurityError,
  SDK_ENDPOINTS,
  assertSafeHeader,
  assertSafePath,
  assertSafePayload,
  buildUrl,
  createSingleFlight,
  fillPath,
  pathParamNames,
  redactUrl,
  withQuery,
  type ClientMethod,
  type OtoroshiClientOptions,
  type RequestOptions,
  type SdkEndpoint,
} from "./client";

export {
  MCP_TOOLS,
  MCP_TOOLS_BY_NAME,
  callMcpTool,
  createMcpClient,
  type McpTool,
} from "./mcp";
