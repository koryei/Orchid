/**
 * Public surface of the Azure API Management SDK package:
 * the zero-dependency client, its types and the semantic MCP server.
 */
export {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type ClientOptions,
  type EndpointSpec,
  type ErrorBodyContract,
  type ErrorFieldContract,
  type FetchLike,
  type PathValue,
  type QueryValue,
  type RegionContract,
  type RegionListResult,
  type RequestOptions,
  type ServiceParams,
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
