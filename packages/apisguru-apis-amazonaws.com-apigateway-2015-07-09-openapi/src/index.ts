/** Public surface of the Amazon API Gateway (2015-07-09) SDK and MCP server. */
export {
  ApiGatewayAbortError,
  ApiGatewayClient,
  ApiGatewayError,
  DEFAULT_BASE_URL,
  DEFAULT_REGION,
  SDK_ENDPOINTS,
  createClient,
  findEndpoint,
  pathParamsOf,
  templateOf,
  type ApiGatewayClientConfig,
  type CallArgs,
  type EndpointSpec,
  type JsonObject,
  type RequestOptions,
} from "./client";
export { appendQuery, encodePathParam, fillPath, resolveSameOrigin, type QueryValue } from "./url";
export {
  MCP_TOOLS,
  TOOL_INPUT_SHAPE,
  callTool,
  findTool,
  getSharedClient,
  listTools,
  schemaFor,
  type McpTool,
  type ToolInput,
} from "./mcp";
