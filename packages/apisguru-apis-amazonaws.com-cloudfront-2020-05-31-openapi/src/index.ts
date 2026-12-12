/**
 * Public entry point for the Amazon CloudFront (2020-05-31) SDK and MCP server.
 */
export {
  API_VERSION,
  CloudFrontApiError,
  CloudFrontClient,
  DEFAULT_BASE_URL,
  SDK_ENDPOINTS,
  SDK_OPERATIONS,
  appendQuery,
  assertSafeHeader,
  assertSafeJson,
  assertSafePathValue,
  buildOperationHeaders,
  buildOperationPath,
  checkSafeJson,
  createClient,
  expandPath,
  findOperation,
  redactSecrets,
  resolveSameOrigin,
} from "./client";
export type {
  CallRequest,
  CloudFrontClientConfig,
  EndpointSpec,
  JsonObject,
  OperationSpec,
  ParamLocation,
  ParamSpec,
  ParamValues,
  RequestOptions,
  TokenProvider,
} from "./client";
export { MCP_TOOLS, callTool, findTool, getSharedClient, listTools } from "./mcp";
export type { McpTool } from "./mcp";
