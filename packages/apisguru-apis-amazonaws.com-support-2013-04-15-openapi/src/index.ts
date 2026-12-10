/**
 * AWS Support (2013-04-15) zero-dependency SDK and semantic MCP server.
 */
export {
  API_VERSION,
  DEFAULT_BASE_URL,
  DEFAULT_REGION,
  OPERATION_IDS,
  SDK_ENDPOINTS,
  SupportApiError,
  SupportClient,
  TARGET_PATH,
  TARGET_PREFIX,
  appendQuery,
  createClient,
  resolveSameOrigin,
} from "./client";
export type {
  Attachment,
  AttachmentDetails,
  CaseDetails,
  Communication,
  EndpointSpec,
  JsonObject,
  OperationId,
  RequestOptions,
  Service,
  SeverityLevel,
  SupportClientConfig,
  TrustedAdvisorCheckRefreshStatus,
} from "./client";
export { MCP_TOOLS, callTool, findTool, getSharedClient, listTools } from "./mcp";
export type { McpTool, McpToolContext } from "./mcp";
