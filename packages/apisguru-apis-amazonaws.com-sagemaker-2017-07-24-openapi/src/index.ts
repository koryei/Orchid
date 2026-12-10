/** Public surface of the Amazon SageMaker 2017-07-24 SDK and MCP server. */
export {
  DEFAULT_BASE_URL,
  DEFAULT_REGION,
  SDK_ENDPOINTS,
  SageMakerApiError,
  SageMakerClient,
  TARGET_HEADER,
  TARGET_PREFIX,
  buildTarget,
  createClient,
  resolveSameOrigin,
  stripFragment,
  type EndpointSpec,
  type JsonObject,
  type OperationId,
  type QueryParams,
  type RequestOptions,
  type SageMakerClientConfig,
} from "./client";
export {
  OPERATION_IDS,
  OPERATION_METHODS,
  OPERATION_PATH,
  isOperationId,
  operationPath,
} from "./operations";
export {
  MCP_TOOLS,
  callTool,
  findTool,
  getSharedClient,
  listTools,
  type McpTool,
} from "./mcp";
