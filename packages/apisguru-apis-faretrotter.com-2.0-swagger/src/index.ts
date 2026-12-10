/**
 * Public entry point for the Faretrotter Travel API SDK and MCP server.
 */
export {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  fillPath,
  type Call,
  type ClientOptions,
  type EndpointSpec,
  type FetchLike,
  type Operator,
  type PathParams,
  type Place,
  type PlacesQuery,
  type PlacesResponse,
  type QueryValue,
  type RequestEcho,
  type RequestOptions,
  type RouteLeg,
  type RouteQuery,
  type RoutesResponse,
  type StatusEnvelope,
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
