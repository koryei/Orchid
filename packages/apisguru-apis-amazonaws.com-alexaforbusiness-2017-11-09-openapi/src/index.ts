/**
 * Public entry point for the Alexa For Business SDK and MCP server.
 */
export {
  AlexaForBusinessClient,
  AlexaForBusinessError,
  DEFAULT_BASE_URL,
  DEFAULT_REGION,
  OPERATIONS,
  SDK_ENDPOINTS,
  SERVICE_NAME,
  createClient,
  type AlexaForBusinessClientConfig,
  type EndpointSpec,
  type JsonObject,
  type OperationId,
  type OperationMethod,
  type Operations,
  type RequestOptions,
} from "./client";
export {
  MCP_TOOLS,
  assertFullCoverage,
  callTool,
  findTool,
  getSharedClient,
  listTools,
  type McpTool,
} from "./mcp";
export { appendQuery, resolveSameOrigin } from "./url";
