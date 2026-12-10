/**
 * Public entry point for the AWS CloudTrail zero-dependency SDK and semantic
 * MCP server.
 */
export {
  ApiError,
  CloudTrailClient,
  OPERATION_IDS,
  SDK_ENDPOINTS,
  createClient,
  type ClientOptions,
  type CloudTrailInputMap,
  type CloudTrailOperationId,
  type EndpointSpec,
  type FetchLike,
  type JsonObject,
  type JsonValue,
  type RequestOptions,
  type Tag,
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
