/**
 * Amazon Lex Model Building Service 2017-04-19 zero-dependency SDK and
 * semantic MCP server.
 */
export {
  API_VERSION,
  DEFAULT_BASE_URL,
  DEFAULT_REGION,
  LexApiError,
  LexClient,
  OPERATION_IDS,
  SDK_ENDPOINTS,
  SERVICE_NAME,
  appendQuery,
  createClient,
  requestPath,
  resolveSameOrigin,
} from "./client";
export type {
  EndpointSpec,
  JsonObject,
  LexClientConfig,
  QueryParams,
  QueryValue,
  RequestOptions,
} from "./client";
export { MCP_TOOLS, callTool, findTool, getSharedClient, listTools } from "./mcp";
export type { McpTool, McpToolContext } from "./mcp";
