/**
 * Amazon DynamoDB Accelerator (DAX) 2017-04-19 zero-dependency SDK and
 * semantic MCP server.
 */
export {
  API_VERSION,
  DEFAULT_BASE_URL,
  DEFAULT_REGION,
  DaxApiError,
  DaxClient,
  OPERATION_IDS,
  SDK_ENDPOINTS,
  TARGET_PATH,
  TARGET_PREFIX,
  appendQuery,
  createClient,
  resolveSameOrigin,
} from "./client";
export type {
  Cluster,
  DaxClientConfig,
  Endpoint,
  EndpointSpec,
  JsonObject,
  OperationId,
  ParameterGroup,
  RequestOptions,
  SubnetGroup,
  Tag,
} from "./client";
export { MCP_TOOLS, callTool, findTool, getSharedClient, listTools } from "./mcp";
export type { McpTool, McpToolContext } from "./mcp";
