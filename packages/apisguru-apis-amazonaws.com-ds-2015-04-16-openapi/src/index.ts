/**
 * Public entry point of the AWS Directory Service SDK and MCP server.
 */
export {
  DEFAULT_BASE_URL,
  DEFAULT_REGION,
  DsApiError,
  DsClient,
  OPERATION_IDS,
  ROUTES,
  SDK_ENDPOINTS,
  SERVICE_TARGET_PREFIX,
  createClient,
} from "./client";

export { MCP_TOOLS, callTool, findTool, getSharedClient, listTools } from "./mcp";

export type { McpTool, McpToolContext } from "./mcp";
export type {
  Callable,
  DsClientConfig,
  EndpointMethods,
  JsonObject,
  OperationId,
  RequestOptions,
  Route,
} from "./client";
export type * from "./types";

export {
  SingleFlightTokenProvider,
  UnsafeInputError,
  assertSafeHeader,
  assertSafePathSegment,
  hardenPayload,
  isSafePath,
  redactSecrets,
} from "@factory/core/kits/apisguru-apis-amazonaws.com-ds-2015-04-16-openapi/security";
export type {
  PayloadLimits,
  TokenProvider,
} from "@factory/core/kits/apisguru-apis-amazonaws.com-ds-2015-04-16-openapi/security";
export { appendQuery } from "@factory/core/kits/apisguru-apis-amazonaws.com-ds-2015-04-16-openapi/query";
export { resolveSameOrigin } from "@factory/core/kits/apisguru-apis-amazonaws.com-ds-2015-04-16-openapi/url";
