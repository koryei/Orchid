/**
 * Public surface of the Bare Metal Solution API package.
 */

export {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  paramsFor,
  type CallOptions,
  type ClientOptions,
  type EndpointSpec,
  type FetchLike,
  type PathParams,
  type QueryValue,
  type RequestOptions,
} from "./client";

export {
  ENDPOINTS,
  expandPath,
  pathParams,
  toolName,
  type EndpointRow,
} from "./endpoints/index";

export {
  MCP_SERVER,
  MCP_TOOLS,
  createMcpServer,
  createMcpTools,
  schemaFor,
  type McpServer,
  type McpTextContent,
  type McpTool,
  type McpToolResult,
} from "./mcp";
