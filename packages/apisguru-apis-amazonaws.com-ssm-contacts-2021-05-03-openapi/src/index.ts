/**
 * AWS Systems Manager Incident Manager Contacts (2021-05-03) zero-dependency
 * SDK and semantic MCP server.
 */
export {
  API_VERSION,
  DEFAULT_BASE_URL,
  DEFAULT_REGION,
  OPERATION_IDS,
  SDK_ENDPOINTS,
  SsmContactsApiError,
  SsmContactsClient,
  TARGET_PATH,
  TARGET_PREFIX,
  appendQuery,
  createClient,
  resolveSameOrigin,
} from "./client";
export type {
  ContactChannelAddress,
  EndpointSpec,
  JsonObject,
  OperationId,
  Paginated,
  RequestOptions,
  SsmContactsClientConfig,
  Tag,
} from "./client";
export { MCP_TOOLS, callTool, findTool, getSharedClient, listTools } from "./mcp";
export type { McpTool } from "./mcp";
