/**
 * Public entry point of the Amazon Cognito Identity Provider SDK package.
 */
export {
  CognitoIdpApiError,
  CognitoIdpClient,
  createClient,
  DEFAULT_BASE_URL,
  DEFAULT_REGION,
  JSON_CONTENT_TYPE,
  OPERATION_IDS,
  QUERY_OPERATIONS,
  SDK_ENDPOINTS,
  SERVICE_TARGET_PREFIX,
  operationPath,
} from "./client";
export type {
  CognitoIdpClientConfig,
  EndpointSpec,
  JsonObject,
  OperationId,
  RequestOptions,
} from "./client";
export { appendQuery } from "./query";
export type { QueryValue } from "./query";
export { MCP_TOOLS, callTool, findTool, getSharedClient, listTools } from "./mcp";
export type { McpTool, McpToolContext } from "./mcp";
