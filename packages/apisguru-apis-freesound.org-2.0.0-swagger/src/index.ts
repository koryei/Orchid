/**
 * Public entry point for the Freesound API v2 SDK and MCP server.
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
  type JsonValue,
  type PathParams,
  type QueryValue,
  type SearchResponse,
  type SearchSort,
  type Sound,
  type SoundOptions,
  type TextSearchOptions,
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
