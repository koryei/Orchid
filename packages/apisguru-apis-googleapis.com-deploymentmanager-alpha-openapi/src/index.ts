/** Public surface of the Cloud Deployment Manager V2 (alpha) SDK + MCP server. */
export {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  fillPath,
  type ClientOptions,
  type EndpointRequest,
  type EndpointSpec,
  type FetchLike,
  type PathParams,
  type QueryValue,
  type RequestOptions,
} from "./client";
export {
  MCP_SERVER,
  MCP_TOOLS,
  createMcpServer,
  createMcpTools,
  pathParamNames,
  schemaFor,
  toolName,
  type McpServer,
  type McpTextContent,
  type McpTool,
  type McpToolResult,
} from "./mcp";
export { API_PREFIX, ENDPOINT_ROWS, type EndpointRow } from "./endpoints/table";
