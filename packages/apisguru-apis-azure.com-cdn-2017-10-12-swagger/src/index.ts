/**
 * Public surface of the Azure CDN Management API SDK and its MCP server.
 *
 * The request engine, the operation table, the input guards and the domain
 * models live in the shared `@factory/core` kit for this API, so this entry
 * point only re-exports them.
 */
export {
  ApiError,
  OrchidClient,
  buildClientUrl,
  createClient,
} from "@factory/core/kits/apisguru-apis-azure.com-cdn-2017-10-12-swagger/client-impl";
export {
  BODY_METHODS,
  SDK_ENDPOINTS,
} from "@factory/core/kits/apisguru-apis-azure.com-cdn-2017-10-12-swagger/endpoints";
export {
  encodeSegment,
  redactSecrets,
  sanitizeHeaderName,
  sanitizeHeaderValue,
  sanitizeJson,
  sanitizeQueryKey,
  sanitizeQueryValue,
} from "@factory/core/kits/apisguru-apis-azure.com-cdn-2017-10-12-swagger/guards";
export type {
  ApiMethod,
  ApiMethods,
  ApiParams,
  ApiVersionParams,
  ClientOptions,
  CustomDomainParams,
  EndpointParams,
  EndpointSpec,
  FetchLike,
  OperationMethod,
  OriginParams,
  ProfileParams,
  QueryValue,
  RequestOptions,
  ResourceGroupParams,
  SubscriptionParams,
} from "@factory/core/kits/apisguru-apis-azure.com-cdn-2017-10-12-swagger/api-params";
export type * from "@factory/core/kits/apisguru-apis-azure.com-cdn-2017-10-12-swagger/models";

export type { ApiMethod as OperationMethodShape, ApiMethods as OperationMethods } from "./methods";

export {
  MCP_SERVER,
  MCP_TOOLS,
  createMcpServer,
  createMcpTools,
  inspectInput,
  type McpServer,
  type McpTextContent,
  type McpTool,
  type McpToolResult,
} from "./mcp";
