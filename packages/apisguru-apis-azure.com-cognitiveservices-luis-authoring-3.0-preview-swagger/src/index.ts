export {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type CallOptions,
  type ClientOptions,
  type EndpointSpec,
  type FetchLike,
  type JsonValue,
  type PathParams,
  type QueryValue,
  type RequestOptions,
} from "./client";

export {
  MCP_SERVER,
  MCP_TOOLS,
  createMcpServer,
  createMcpTools,
  type McpServer,
  type McpTextContent,
  type McpTool,
  type McpToolResult,
} from "./mcp";

export { HardenedClient, createHardenedClient } from "./hardened";

export { HARDENED_MCP_TOOLS, TOOL_BOUNDS, assertSafeToolInput, hardenTool } from "./mcp-hardened";

export {
  MAX_ARRAY_LENGTH,
  MAX_BODY_DEPTH,
  MAX_PATH_PARAM_LENGTH,
  MAX_QUERY_VALUE_LENGTH,
  MAX_STRING_LENGTH,
  assertSafeBaseUrl,
  assertSafeBody,
  assertSafeHeader,
  assertSafeKey,
  assertSafePathParam,
  assertSafeQuery,
  isForbiddenKey,
  redactError,
  redactSecret,
} from "./security";
