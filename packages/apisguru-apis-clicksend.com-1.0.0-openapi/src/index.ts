/**
 * Public entry point of the ClickSend SDK / MCP package.
 *
 * Re-exports the zero-dependency SDK client, its types, and the semantic
 * MCP server built on top of it.
 */
export {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type ClientOptions,
  type EndpointSpec,
  type FetchLike,
  type HttpMethod,
  type OperationArgs,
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
  type McpServer,
  type McpTextContent,
  type McpTool,
  type McpToolResult,
} from "./mcp";
