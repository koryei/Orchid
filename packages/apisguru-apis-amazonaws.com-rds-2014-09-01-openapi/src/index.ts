/**
 * Amazon RDS (2014-09-01) zero-dependency SDK and semantic MCP server.
 */
export {
  API_VERSION,
  DEFAULT_BASE_URL,
  DEFAULT_REGION,
  OPERATIONS,
  OPERATION_IDS,
  RdsApiError,
  RdsClient,
  SDK_ENDPOINTS,
  actionPath,
  appendQuery,
  createClient,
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
} from "./client";
export { MCP_TOOLS, callTool, findTool, getSharedClient, listTools } from "./mcp";
export type { McpTool } from "./mcp";
