export {
  DEFAULT_BASE_URL,
  DEFAULT_REGION,
  GameLiftApiError,
  GameLiftClient,
  OPERATIONS,
  SDK_ENDPOINTS,
  TARGET_HEADER,
  TARGET_PREFIX,
  createClient,
  operationPath,
} from "./client";
export type {
  EndpointSpec,
  GameLiftClientConfig,
  JsonObject,
  JsonValue,
  OperationInput,
  OperationInputMap,
  OperationName,
  RequestOptions,
} from "./client";
export { MCP_TOOLS, callTool, createMcpServer, getTool } from "./mcp";
export type { McpTool } from "./mcp";
