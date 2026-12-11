export {
  ConfigApiError,
  ConfigClient,
  DEFAULT_BASE_URL,
  DEFAULT_REGION,
  OPERATION_IDS,
  SDK_ENDPOINTS,
  SERVICE_TARGET_PREFIX,
  appendQuery,
  createClient,
  operationPath,
} from "./client";

export { resolveSameOrigin } from "./http";

export type {
  AggregateResourceIdentifier,
  ConfigClientConfig,
  ConfigRequest,
  ConfigResponse,
  EmptyResult,
  EndpointSpec,
  JsonObject,
  OperationId,
  RequestOptions,
  ResourceKey,
  Tag,
} from "./client";

export { MCP_TOOLS, callTool, findTool, getSharedClient, listTools } from "./mcp";

export type { McpTool } from "./mcp";
