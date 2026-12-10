/**
 * Public entry point of the Google Content API for Shopping SDK package.
 *
 * Re-exports the zero-dependency SDK client and the semantic MCP server.
 */
export {
  ApiError,
  ContentClient,
  SDK_ENDPOINTS,
  createClient,
} from "./client";
export type {
  CallOptions,
  ClientOptions,
  EndpointSpec,
  FetchLike,
  JsonObject,
  JsonValue,
  MethodName,
  OperationId,
  OperationMethods,
  PathValue,
  QueryValue,
} from "./client";
export {
  MCP_SERVER,
  MCP_TOOLS,
  createMcpServer,
  createMcpTools,
} from "./mcp";
export type { McpServer, McpTextContent, McpTool, McpToolResult } from "./mcp";
