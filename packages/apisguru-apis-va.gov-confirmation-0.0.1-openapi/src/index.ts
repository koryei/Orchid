export {
  API_KEY_HEADER,
  ApiError,
  DEFAULT_BASE_URL,
  SDK_ENDPOINTS,
  VeteranConfirmationClient,
  createClient,
} from "./client";

export type {
  ApiErrorBody,
  ApiErrorDetail,
  AuthorizationErrorBody,
  ClientOptions,
  EndpointSpec,
  FetchLike,
  JsonValue,
  QueryValue,
  RequestOptions,
  VeteranGender,
  VeteranStatus,
  VeteranStatusConfirmation,
  VeteranStatusRequest,
} from "./client";

export {
  MCP_SERVER,
  MCP_TOOLS,
  createMcpServer,
  createMcpTools,
  veteranStatusRequestSchema,
} from "./mcp";

export type { McpServer, McpTextContent, McpTool, McpToolResult } from "./mcp";
