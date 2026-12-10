/**
 * Public entry point of the Amazon Connect Customer Profiles SDK package.
 */
export {
  DEFAULT_BASE_URL,
  DEFAULT_MAX_RETRIES,
  DEFAULT_REGION,
  DEFAULT_SERVICE_NAME,
  DEFAULT_TIMEOUT_MS,
  CustomerProfilesApiError,
  CustomerProfilesClient,
  OPERATIONS,
  OPERATIONS_BY_ID,
  OPERATION_IDS,
  SDK_ENDPOINTS,
  appendQuery,
  createClient,
  fillPath,
  operationFor,
  resolveSameOrigin,
} from "./client";

export type {
  CustomerProfilesClientConfig,
  EndpointSpec,
  HttpMethod,
  JsonObject,
  OperationId,
  OperationSpec,
  PathParams,
  QueryParams,
  RequestArgs,
  RequestOptions,
} from "./client";

export { MCP_TOOLS, callTool, describeOperation, findTool, getSharedClient, inputSchemaFor, listTools } from "./mcp";

export type { McpTool, McpToolContext } from "./mcp";
