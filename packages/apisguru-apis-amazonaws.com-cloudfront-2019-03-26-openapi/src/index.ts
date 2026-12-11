/**
 * Public entry point for the Amazon CloudFront (2019-03-26) SDK and MCP server.
 */
export {
  API_VERSION,
  CloudFrontApiError,
  CloudFrontClient,
  DEFAULT_BASE_URL,
  SDK_ENDPOINTS,
  appendQuery,
  assertSafeHeader,
  assertSafeJson,
  assertSafePathValue,
  checkSafeJson,
  createClient,
  expandPath,
  redactSecrets,
  resolveSameOrigin,
} from "./client";
export type {
  CloudFrontClientConfig,
  CommonParams,
  DistributionParams,
  EndpointSpec,
  IfMatchParams,
  InvalidationParams,
  JsonObject,
  OriginAccessIdentityParams,
  RequestOptions,
  SdkEndpoint,
  TokenProvider,
} from "./client";
export { MCP_TOOLS, callTool, findTool, getSharedClient, listTools } from "./mcp";
export type { McpTool } from "./mcp";
