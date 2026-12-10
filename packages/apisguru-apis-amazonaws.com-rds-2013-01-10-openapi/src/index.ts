export {
  API_VERSION,
  DEFAULT_BASE_URL,
  DEFAULT_REGION,
  RdsApiError,
  RdsClient,
  OPERATIONS,
  SDK_ENDPOINTS,
  SIGNING_NAME,
  appendQuery,
  createClient,
  resolveSameOrigin,
  sanitizeHeaderValue,
  serializeParams,
} from "./client";

export type {
  AuthHeaders,
  EndpointSpec,
  OperationName,
  ParamValue,
  QueryParams,
  RdsClientConfig,
  RequestOptions,
} from "./client";

export { MCP_TOOLS, callTool, findTool, getSharedClient, listTools } from "./mcp";

export type { McpTool } from "./mcp";
