/**
 * Public entry point of the PasswordUtility.Web SDK package.
 *
 * Re-exports the zero-dependency HTTP client, its types, and the semantic MCP
 * server built on top of it.
 */
export {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type ClientOptions,
  type EndpointSpec,
  type FetchLike,
  type GeneratePasswordParams,
  type QueryValue,
  type RequestOptions,
  type ValidatePasswordParams,
} from "./client";

export {
  MCP_SERVER,
  MCP_TOOLS,
  createMcpServer,
  createMcpTools,
  type McpServer,
  type McpTextContent,
  type McpTool,
  type McpToolResult,
} from "./mcp";
