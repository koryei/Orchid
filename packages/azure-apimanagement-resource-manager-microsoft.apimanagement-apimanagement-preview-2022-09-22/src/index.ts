/**
 * Public surface of the Azure API Management workspace SDK and MCP server.
 */
export {
  ApiManagementClient,
  ApiManagementError,
  SDK_ENDPOINTS,
  OPERATION_IDS,
  buildUrl,
  endpointByOperationId,
} from "./client";
export type {
  ApiManagementClientOptions,
  CallArgs,
  RequestOptions,
  SdkEndpoint,
} from "./client";
export {
  MCP_TOOLS,
  MCP_TOOLS_BY_NAME,
  callMcpTool,
  rowPathParameters,
  schemaForRow,
  toolForRow,
  toolNameFromOperationId,
} from "./mcp";
export type { McpTool, McpToolArgs } from "./mcp";
export { API_BASE_PATH, ENDPOINT_TABLE, rowPath } from "./endpoints";
export type { EndpointRow } from "./endpoints";
