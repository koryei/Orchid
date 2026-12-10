/**
 * Public entry point for the Vonage Business Cloud Reports SDK and MCP server.
 */
export {
  VonageReportsClient,
  ApiError,
  SDK_ENDPOINTS,
  buildUrl,
  createClient,
} from "./client.js";

export type {
  CallDirection,
  CallLog,
  CallLogsEmbeddedObject,
  CallLogsHalResponse,
  CallLogsQuery,
  ClientConfig,
  DetailedInvalidParam,
  EndpointSpec,
  ErrorResponse,
  FetchLike,
  HrefLink,
  HttpMethod,
  Json,
  Links,
  QueryParams,
  QueryValue,
  RequestOptions,
  ValidationErrorsResponse,
} from "./client.js";

export {
  MCP_TOOLS,
  callTool,
  createToolContext,
  listTools,
} from "./mcp.js";

export type { McpTool, McpToolContext } from "./mcp.js";
