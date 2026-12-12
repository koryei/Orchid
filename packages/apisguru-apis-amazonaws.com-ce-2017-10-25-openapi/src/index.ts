/**
 * Public surface of the AWS Cost Explorer SDK and MCP server.
 *
 * The heavy lifting (transport, retry, URL locking, payload hardening) lives in
 * @factory/core; this package re-exports the pieces callers use plus its own
 * endpoint table and MCP tool surface.
 */
export {
  CostExplorerApiError,
  CostExplorerClient,
  DEFAULT_BASE_URL,
  DEFAULT_REGION,
  OPERATION_IDS,
  SDK_ENDPOINTS,
  SERVICE_TARGET_PREFIX,
  createClient,
} from "./client";

export type {
  CostExplorerClientConfig,
  CostExplorerMethods,
  EmptyResult,
  EndpointSpec,
  JsonObject,
  OperationResponse,
  RequestOptions,
  UpdateAnomalyMonitorRequest,
} from "./client";

export { appendQuery } from "./query";
export { assertSafePath, resolveSameOrigin } from "./url";
export {
  UnsafeInputError,
  hasControlChars,
  isBlockedKey,
  redactSecrets,
  sanitizeHeaders,
  singleFlight,
  stripUnsafeKeys,
} from "./security";

export type { SingleFlight } from "./security";

export {
  MAX_PAYLOAD_DEPTH,
  MAX_PAYLOAD_NODES,
  MAX_STRING_LENGTH,
  assertBoundedPayload,
  isForbiddenKey,
} from "./bounds";

export { MCP_TOOLS, callTool, findTool, getSharedClient, listTools } from "./mcp";

export type { McpTool, McpToolContext } from "./mcp";
