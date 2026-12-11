/**
 * Public entry point of the Route 53 Domains SDK and MCP server.
 *
 * Everything is re-exported from the modules that own it; there are no
 * runtime definitions here, so importing `index.ts` adds nothing to a bundle
 * that already imports the client.
 */
export {
  DEFAULT_BASE_URL,
  DEFAULT_REGION,
  OPERATION_IDS,
  Route53DomainsApiError,
  Route53DomainsClient,
  SDK_ENDPOINTS,
  SERVICE_TARGET_PREFIX,
  createClient,
  parseRetryAfter,
  prepareHeaders,
  preparePayload,
  safeErrorDetails,
  targetPath,
} from "./client";

export { PAGINATED, methodName } from "./operations";

export { appendQuery } from "./query";
export { resolveSameOrigin, assertSafePath } from "./url";

export {
  DEFAULT_JSON_LIMITS,
  SingleFlightCredentials,
  assertJsonWithinLimits,
  assertSafeHeader,
  collectSecrets,
  isDangerousKey,
  redactJson,
  redactSecrets,
  sanitizeHeaders,
  sanitizeJson,
} from "./security";

export {
  MCP_TOOLS,
  callTool,
  callToolSafely,
  findTool,
  getSharedClient,
  listTools,
} from "./mcp";

export type { CredentialProvider, JsonLimits } from "./security";
export type { McpTool, McpToolContext } from "./mcp";
export type { OperationName } from "./operations";
export type {
  ApiResult,
  CheckDomainAvailabilityRequest,
  EndpointSpec,
  JsonObject,
  RenewDomainRequest,
  RequestOptions,
  Route53DomainsClientConfig,
  SdkMethods,
} from "./types";
