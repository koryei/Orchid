/**
 * Amazon RDS (2014-09-01) zero-dependency SDK and semantic MCP server.
 */
export {
  API_VERSION,
  DEFAULT_BASE_URL,
  DEFAULT_REGION,
  OPERATIONS,
  OPERATION_IDS,
  RdsAbortError,
  RdsApiError,
  RdsClient,
  RdsTimeoutError,
  SDK_ENDPOINTS,
  actionPath,
  appendQuery,
  createClient,
  parseRetryAfter,
  resolveSameOrigin,
} from "./client";
export type {
  EndpointSpec,
  JsonObject,
  Operation,
  OperationParam,
  ParamKind,
  ParamValue,
  RequestOptions,
  RdsClientConfig,
  RdsResult,
  TokenSource,
} from "./client";
export { MCP_TOOLS, callTool, findTool, getSharedClient, listTools } from "./mcp";
export type { McpTool } from "./mcp";
