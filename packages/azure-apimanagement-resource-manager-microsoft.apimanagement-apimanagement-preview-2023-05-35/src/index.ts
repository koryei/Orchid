/**
 * Public entry point for the Azure API Management TagResource SDK and MCP server.
 */
export {
  ApiError,
  ApiManagementClient,
  DEFAULT_API_VERSION,
  DEFAULT_BASE_URL,
  SDK_ENDPOINTS,
  buildUrl,
  createClient,
} from "./client.js";

export type {
  AssociatedResource,
  ClientConfig,
  EndpointSpec,
  ErrorResponse,
  FetchLike,
  HttpMethod,
  Json,
  QueryParams,
  QueryValue,
  RequestOptions,
  TagResourceCollection,
  TagResourceContract,
  TagResourceListQuery,
  TagResourcePathParams,
} from "./client.js";

export { MCP_TOOLS, callTool, createToolContext, listTools } from "./mcp.js";

export type { McpTool, McpToolContext, TagResourceListInput } from "./mcp.js";
