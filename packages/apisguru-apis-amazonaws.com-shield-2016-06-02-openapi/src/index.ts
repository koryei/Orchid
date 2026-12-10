/**
 * AWS Shield Advanced (2016-06-02) zero-dependency SDK and semantic MCP server.
 */
export {
  API_VERSION,
  DEFAULT_BASE_URL,
  DEFAULT_REGION,
  OPERATION_IDS,
  SDK_ENDPOINTS,
  ShieldApiError,
  ShieldClient,
  TARGET_PATH,
  TARGET_PREFIX,
  appendQuery,
  createClient,
  resolveSameOrigin,
} from "./client";
export type {
  EmergencyContact,
  EndpointSpec,
  JsonObject,
  OperationId,
  Protection,
  ProtectionGroup,
  RequestOptions,
  ShieldClientConfig,
  Tag,
} from "./client";
export { MCP_TOOLS, callTool, findTool, getSharedClient, listTools } from "./mcp";
export type { McpTool, McpToolContext } from "./mcp";
