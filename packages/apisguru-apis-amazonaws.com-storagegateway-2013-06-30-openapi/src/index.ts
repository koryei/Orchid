/**
 * Public entry point for the AWS Storage Gateway SDK and MCP server.
 */
export {
  CONTENT_TYPE,
  DEFAULT_BASE_URL,
  DEFAULT_REGION,
  OPERATION_IDS,
  PAGINATED_OPERATIONS,
  SDK_ENDPOINTS,
  SERVICE_TARGET_PREFIX,
  StorageGatewayApiError,
  StorageGatewayClient,
  appendQuery,
  createClient,
  operationPath,
  resolveSameOrigin,
} from "./client.js";

export type {
  EndpointSpec,
  JsonObject,
  JsonValue,
  OperationCall,
  OperationId,
  OperationMethods,
  PageQuery,
  RequestOptions,
  StorageGatewayClientConfig,
} from "./client.js";

export {
  MCP_TOOLS,
  callTool,
  createToolContext,
  findTool,
  getSharedContext,
  listTools,
} from "./mcp.js";

export type { McpTool, McpToolContext, McpToolInput } from "./mcp.js";
