/**
 * Public entry point of the Amazon SES v2 (2019-09-27) SDK + MCP server package.
 */
export {
  DEFAULT_BASE_URL,
  DEFAULT_REGION,
  OPERATIONS,
  SDK_ENDPOINTS,
  SesApiError,
  SesClient,
  appendQuery,
  createClient,
  fillPath,
  resolveSameOrigin,
  type EndpointSpec,
  type JsonObject,
  type OperationSpec,
  type PathParams,
  type QueryParams,
  type QueryValue,
  type RequestOptions,
  type RequestSpec,
  type SesClientConfig,
} from "./client";

export {
  MCP_TOOLS,
  callTool,
  findTool,
  getSharedClient,
  listTools,
  type McpTool,
} from "./mcp";
