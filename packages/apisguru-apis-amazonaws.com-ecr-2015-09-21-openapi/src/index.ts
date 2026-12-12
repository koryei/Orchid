export {
  DEFAULT_BASE_URL,
  DEFAULT_REGION,
  EcrApiError,
  EcrClient,
  OPERATION_IDS,
  SDK_ENDPOINTS,
  SERVICE_TARGET_PREFIX,
  createClient,
} from "./client";
export type { EndpointSpec, EcrClientConfig, JsonObject, OperationId, RequestOptions } from "./client";

export { appendQuery } from "./query";
export { resolveSameOrigin } from "./url";

export { MCP_TOOLS, callTool, findTool, getSharedClient, listTools } from "./mcp";
export type { McpTool, McpToolContext } from "./mcp";

export { createTokenProvider } from "./auth";
export type { TokenProvider, TokenRefresher } from "./auth";
export {
  MAX_INPUT_DEPTH,
  MAX_INPUT_NODES,
  assertSafeHeader,
  assertSafeInput,
  redactSecrets,
  sanitizeHeaders,
  stripUnsafeKeys,
} from "./safety";
export { guardFetch } from "./transport";
export type { FetchLike } from "./transport";
export { createAuthProvider, createSecureClient } from "./secure";
export type { SecureClientConfig } from "./secure";
export { HARDENED_MCP_TOOLS, callHardenedTool, findHardenedTool, hardenTool } from "./hardened";
export { bounded } from "./schema";
