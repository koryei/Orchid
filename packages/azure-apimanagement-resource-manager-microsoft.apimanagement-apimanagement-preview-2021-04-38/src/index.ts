/**
 * Public surface of the Azure API Management product SDK package.
 *
 * - `./client` zero-dependency Web Standards SDK
 * - `./mcp` semantic MCP server with strict Zod schemas
 */
export {
  ApiError,
  ApiManagementClient,
  DEFAULT_API_VERSION,
  DEFAULT_BASE_URL,
  SDK_ENDPOINTS,
  createClient,
  type CallParams,
  type ClientOptions,
  type EndpointSpec,
  type EntityTag,
  type FetchLike,
  type ListQuery,
  type QueryValue,
  type RequestBody,
  type RequestOptions,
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
