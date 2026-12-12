/**
 * Public entry point of the AWS Direct Connect SDK and MCP server.
 */
export {
  DEFAULT_BASE_URL,
  DEFAULT_REGION,
  DirectConnectApiError,
  DirectConnectClient,
  OPERATION_IDS,
  SDK_ENDPOINTS,
  SERVICE_TARGET_PREFIX,
  TARGET_PATH_PREFIX,
  TARGET_PREFIX,
  TokenRefresher,
  createClient,
} from "./client";

export { MCP_TOOLS, callTool, findTool, getSharedClient, listTools, toolMethod } from "./mcp";

export type { McpTool, McpToolContext } from "./mcp";

export type {
  EndpointSpec,
  DirectConnectClientConfig,
  JsonObject,
  RequestOptions,
  TokenProvider,
} from "./client";

export {
  MAX_MCP_INPUT_DEPTH,
  MAX_MCP_INPUT_NODES,
  MAX_MCP_STRING_LENGTH,
  MAX_PAYLOAD_DEPTH,
  REDACTED,
  assertBoundedInput,
  assertSafeHeader,
  assertSafePath,
  redactError,
  redactSecrets,
  sanitizePayload,
} from "@factory/core/kits/apisguru-apis-amazonaws.com-directconnect-2012-10-25-openapi/guard";

export { appendQuery, resolveSameOrigin } from "@factory/core/kits/apisguru-apis-amazonaws.com-directconnect-2012-10-25-openapi/url";

export { OPERATIONS, OPERATIONS_BY_ID, requireOperation } from "./table";
