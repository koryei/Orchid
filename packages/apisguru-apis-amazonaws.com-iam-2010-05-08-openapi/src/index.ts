/**
 * Public surface of the IAM SDK package: the zero-dependency client, the
 * semantic MCP server, the shared endpoint table and the transport helpers.
 */
export {
  API_VERSION,
  DEFAULT_BASE_URL,
  IamApiError,
  IamClient,
  SDK_ENDPOINTS,
  actionOf,
  createClient,
  type EndpointSpec,
  type IamClientConfig,
  type IamResponse,
  type ParamValue,
  type QueryInput,
  type RequestOptions,
} from "./client";
export {
  MCP_TOOLS,
  TOOL_INPUT_SCHEMA,
  callTool,
  findTool,
  getSharedClient,
  listTools,
  type McpTool,
  type ToolInput,
} from "./mcp";
export { ACTION_NAMES } from "./actions";
export { POLLUTION_KEYS, assertSafeHeader, backoffMs, isAborted, sleep } from "./transport";
