/**
 * Public entry point for the Amazon CloudWatch Logs zero-dependency SDK and
 * semantic MCP server.
 */
export {
  ApiError,
  LogsClient,
  OPERATION_IDS,
  SDK_ENDPOINTS,
  createClient,
  type ClientOptions,
  type EndpointSpec,
  type FetchLike,
  type InputLogEvent,
  type JsonObject,
  type JsonValue,
  type LogsInputMap,
  type LogsOperationId,
  type MetricTransformation,
  type RequestOptions,
  type Tags,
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
export type { ClientOptions as McpClientOptions } from "./mcp";
