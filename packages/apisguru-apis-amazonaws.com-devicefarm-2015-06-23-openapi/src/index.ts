/** Public entry point of the AWS Device Farm SDK and MCP server package. */
export {
  DeviceFarmClient,
  DeviceFarmApiError,
  createClient,
  operationPath,
  resolveSameOrigin,
  SDK_ENDPOINTS,
  OPERATION_IDS,
  DEFAULT_BASE_URL,
  DEFAULT_REGION,
  SERVICE_TARGET_PREFIX,
  CONTENT_TYPE,
  type DeviceFarmClientConfig,
  type EndpointSpec,
  type JsonObject,
  type OperationId,
  type RequestOptions,
} from "./client";

export {
  MCP_TOOLS,
  MCP_OPERATION_IDS,
  callTool,
  findTool,
  getSharedClient,
  listTools,
  missingOperations,
  type McpTool,
  type McpToolContext,
} from "./mcp";
