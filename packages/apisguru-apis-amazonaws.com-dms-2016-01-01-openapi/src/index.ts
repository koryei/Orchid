export {
  DEFAULT_BASE_URL,
  DEFAULT_REGION,
  DmsApiError,
  DmsClient,
  OPERATIONS,
  SDK_ENDPOINTS,
  SERVICE_TARGET_PREFIX,
  createClient,
  operationPath,
} from "./client";

export { appendQuery } from "./query";
export { resolveSameOrigin } from "./url";

export type {
  DmsApi,
  DmsClientConfig,
  EndpointSpec,
  JsonObject,
  OperationFn,
  OperationId,
  RequestOptions,
} from "./client";

export { MCP_TOOLS, callTool, findTool, getSharedClient, listTools } from "./mcp";

export type { McpTool, McpToolContext } from "./mcp";
