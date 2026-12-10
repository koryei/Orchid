/**
 * Public entry point for the Azure API Management private endpoint
 * connection SDK and MCP server.
 */
export {
  ApiError,
  ApiManagementClient,
  SDK_ENDPOINTS,
  buildUrl,
  createClient,
} from "./client.js";

export type {
  ClientConfig,
  EndpointSpec,
  ErrorDetail,
  ErrorResponse,
  FetchLike,
  HttpMethod,
  Json,
  PrivateEndpoint,
  PrivateEndpointConnection,
  PrivateEndpointConnectionListResult,
  PrivateEndpointConnectionProperties,
  PrivateEndpointConnectionRequest,
  PrivateLinkResource,
  PrivateLinkResourceListResult,
  PrivateLinkResourceProperties,
  PrivateLinkServiceConnectionState,
  QueryParams,
  QueryValue,
  RequestOptions,
  ServiceScope,
} from "./client.js";

export { MCP_TOOLS, callTool, createToolContext, listTools } from "./mcp.js";

export type { McpTool, McpToolContext } from "./mcp.js";
