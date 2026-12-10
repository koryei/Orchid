export {
  CodeDeployClient,
  CodeDeployApiError,
  DEFAULT_BASE_URL,
  DEFAULT_REGION,
  OPERATION_IDS,
  SDK_ENDPOINTS,
  createClient,
} from "./client";

export type {
  CodeDeployClientConfig,
  EndpointSpec,
  JsonObject,
  RequestOptions,
} from "./client";

export {
  CONTENT_TYPE,
  OPERATIONS,
  SERVICE_TARGET_PREFIX,
  operationPath,
  operationTarget,
} from "./operations";

export type { OperationId, OperationSpec } from "./operations";

export { appendQuery } from "./query";
export { resolveSameOrigin } from "./url";

export { MCP_TOOLS, callTool, findTool, getSharedClient, listTools, setSharedClient } from "./mcp";

export type { JsonValue, McpTool, McpToolContext } from "./mcp";
