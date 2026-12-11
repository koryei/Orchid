/**
 * Public entry point of the ClickSend SDK / MCP package.
 *
 * Re-exports the zero-dependency SDK client, its types, and the semantic
 * MCP server built on top of it.
 */
export {
  ApiError,
  FORBIDDEN_KEYS,
  OrchidClient,
  SDK_ENDPOINTS,
  assertSafeKey,
  createClient,
  redactSecrets,
  safePathSegment,
  safeQueryValue,
  sanitizeHeaderName,
  sanitizeHeaderValue,
  type ClientOptions,
  type EndpointSpec,
  type FetchLike,
  type HttpMethod,
  type OperationArgs,
  type PathParams,
  type QueryValue,
  type RequestOptions,
} from "./client";

export {
  MCP_SERVER,
  MCP_TOOLS,
  MAX_BODY_DEPTH,
  MAX_BODY_NODES,
  MAX_BODY_STRING,
  MAX_PATH_VALUE_LENGTH,
  MAX_QUERY_ENTRIES,
  MAX_QUERY_KEY_LENGTH,
  MAX_QUERY_VALUE_LENGTH,
  createMcpServer,
  createMcpTools,
  pathParamNames,
  type McpServer,
  type McpTextContent,
  type McpTool,
  type McpToolResult,
} from "./mcp";
