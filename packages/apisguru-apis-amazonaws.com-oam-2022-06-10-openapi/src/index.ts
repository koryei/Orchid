/**
 * Public entry point for the Amazon CloudWatch Observability Access Manager
 * zero-dependency SDK and semantic MCP server.
 */
export {
  ApiError,
  OamClient,
  OPERATION_BY_ID,
  OPERATION_IDS,
  OPERATIONS_METADATA,
  SDK_ENDPOINTS,
  createClient,
  operationMethod,
  type ClientOptions,
  type EndpointSpec,
  type FetchLike,
  type HttpMethod,
  type JsonObject,
  type JsonValue,
  type ListAttachedLinksItem,
  type ListLinksItem,
  type ListSinksItem,
  type OamInputMap,
  type OamOperationId,
  type OperationMetadata,
  type RequestOptions,
  type ResourceType,
  type TagMap,
} from "./client";
export {
  MCP_SERVER,
  MCP_TOOLS,
  createMcpServer,
  createMcpTools,
  type McpServer,
  type McpTextContent,
  type McpTool,
  type McpToolListing,
  type McpToolResult,
} from "./mcp";
export type { ClientOptions as McpClientOptions } from "./mcp";
