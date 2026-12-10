export {
  ApiError,
  DEFAULT_API_VERSION,
  DEFAULT_BASE_URL,
  OrchidClient,
  SDK_ENDPOINTS,
  TAG_RESOURCES_PATH,
  createClient,
} from "./client";

export type {
  ClientOptions,
  EndpointSpec,
  ErrorFieldContract,
  ErrorResponse,
  ErrorResponseBody,
  FetchLike,
  PathValue,
  QueryValue,
  RequestOptions,
  Resource,
  ServiceParams,
  TagResourceCollection,
  TagResourceContract,
  TagResourceContractProperties,
  TagResourceListParams,
} from "./client";

export { MCP_SERVER, MCP_TOOLS, createMcpServer, createMcpTools } from "./mcp";

export type { McpServer, McpTextContent, McpTool, McpToolDescriptor, McpToolResult } from "./mcp";
