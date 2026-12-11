/**
 * Public surface of the App Center SDK package: zero-dependency client,
 * typed error and the semantic MCP server.
 */
export {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  expandPath,
  type ClientOptions,
  type EndpointSpec,
  type FetchLike,
  type PathParams,
  type QueryValue,
  type RequestOptions,
} from "./client";

export {
  MCP_SERVER,
  MCP_TOOLS,
  buildInputSchema,
  createMcpServer,
  createMcpTools,
  pathParamNames,
  type McpServer,
  type McpTextContent,
  type McpTool,
  type McpToolResult,
  type ToolInput,
} from "./mcp";
