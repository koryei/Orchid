export {
  ApiError,
  EventCategoriesClient,
  SDK_ENDPOINTS,
  createClient,
  type ClientOptions,
  type EndpointSpec,
  type ErrorResponse,
  type EventCategoryCollection,
  type FetchLike,
  type ListEventCategoriesParams,
  type LocalizableString,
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
