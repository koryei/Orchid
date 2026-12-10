/**
 * Amazon MemoryDB (2021-01-01) zero-dependency SDK and semantic MCP server.
 */
export {
  API_VERSION,
  DEFAULT_BASE_URL,
  DEFAULT_REGION,
  MemoryDbApiError,
  MemoryDbClient,
  OPERATION_IDS,
  SDK_ENDPOINTS,
  TARGET_PATH,
  TARGET_PREFIX,
  appendQuery,
  createClient,
  resolveSameOrigin,
} from "./client";
export type {
  ACL,
  Cluster,
  Endpoint,
  EndpointSpec,
  JsonObject,
  MemoryDbClientConfig,
  OperationId,
  ParameterGroup,
  RequestOptions,
  Snapshot,
  SubnetGroup,
  Tag,
  User,
} from "./client";
export { MCP_TOOLS, callTool, emptyInputSchema, findTool, getSharedClient, listTools } from "./mcp";
export type { McpTool, McpToolContext } from "./mcp";
