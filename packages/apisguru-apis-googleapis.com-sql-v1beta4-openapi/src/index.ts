/**
 * Public surface of the Cloud SQL Admin API (v1beta4) SDK and MCP server.
 */
export {
  API_ROOT,
  SDK_ENDPOINTS,
  ApiError,
  SqlAdminClient,
  createClient,
  type CallParams,
  type ClientOptions,
  type EndpointSpec,
  type FetchLike,
  type JsonObject,
  type PathValue,
  type QueryValue,
  type RequestOptions,
} from "./client";

export {
  MCP_SERVER,
  MCP_TOOLS,
  createMcpServer,
  createMcpTools,
  inputSchemaFor,
  toolNameFor,
  type McpServer,
  type McpTextContent,
  type McpTool,
  type McpToolResult,
} from "./mcp";

export { findEndpoint, pathParamNames } from "./endpoints";
