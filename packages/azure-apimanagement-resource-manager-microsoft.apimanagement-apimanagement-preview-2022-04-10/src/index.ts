/**
 * Public entry point for the Azure API Management resource manager SDK and
 * MCP server.
 */
export {
  ApiManagementClient,
  ApiManagementApiError,
  DEFAULT_API_VERSION,
  DEFAULT_BASE_URL,
  ENDPOINTS,
  PRODUCTS_BY_TAGS_PATH,
  SDK_ENDPOINTS,
  buildUrl,
  pathParamNames,
} from "./client";
export type {
  ApiManagementClientOptions,
  EndpointDef,
  HttpMethod,
  JsonValue,
  OperationArgs,
  ProductsByTagsQuery,
  QueryParamValue,
  QueryParams,
  SdkEndpoint,
  ServicePathParams,
} from "./client";
export { MCP_TOOLS, MCP_TOOLS_BY_NAME, callMcpTool } from "./mcp";
export type { McpTool } from "./mcp";
