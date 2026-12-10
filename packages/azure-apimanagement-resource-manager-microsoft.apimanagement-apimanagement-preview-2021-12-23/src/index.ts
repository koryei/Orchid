/**
 * Public entry point for the Azure API Management Backend SDK and MCP server.
 */
export {
  ApiError,
  ApiManagementBackendClient,
  DEFAULT_API_VERSION,
  SDK_ENDPOINTS,
  buildUrl,
  createClient,
} from "./client.js";

export type {
  BackendAuthorization,
  BackendCollection,
  BackendContract,
  BackendCredentials,
  BackendListQuery,
  BackendPathParams,
  BackendProperties,
  BackendProxy,
  BackendReconnectContract,
  BackendTls,
  BackendUpdateParameters,
  ClientConfig,
  EndpointSpec,
  EntityTagResult,
  ErrorBody,
  FetchLike,
  HttpMethod,
  Json,
  QueryParams,
  QueryValue,
  RequestOptions,
  ServicePathParams,
} from "./client.js";

export { MCP_TOOLS, callTool, createToolContext, listTools } from "./mcp.js";

export type { McpTool, McpToolContext } from "./mcp.js";
