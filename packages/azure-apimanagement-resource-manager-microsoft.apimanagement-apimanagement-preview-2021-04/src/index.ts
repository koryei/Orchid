/**
 * Public entry point for the Azure API Management outbound network
 * dependencies SDK and MCP server.
 */
export {
  ApiManagementOutboundNetworkClient,
  ApiError,
  OUTBOUND_DEPENDENCIES_PATH,
  SDK_ENDPOINTS,
  buildUrl,
  createClient,
} from "./client.js";

export type {
  ClientConfig,
  EndpointDependency,
  EndpointDetail,
  EndpointSpec,
  ErrorResponse,
  FetchLike,
  HttpMethod,
  OutboundEnvironmentEndpoint,
  OutboundEnvironmentEndpointList,
  RequestOptions,
  ServiceParams,
} from "./client.js";

export {
  MCP_TOOLS,
  callTool,
  createToolContext,
  listTools,
} from "./mcp.js";

export type { McpTool, McpToolContext } from "./mcp.js";
