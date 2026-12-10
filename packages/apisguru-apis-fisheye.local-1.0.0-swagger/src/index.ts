/**
 * Public entry point for the FishEye API SDK and MCP server.
 */
export {
  ApiError,
  FishEyeClient,
  SDK_ENDPOINTS,
  createClient,
  fillPath,
  type Call,
  type ChangesetListOptions,
  type ClientOptions,
  type CrossRepositoryQueryOptions,
  type EndpointSpec,
  type FetchLike,
  type JsonValue,
  type ListChangesetsForTextOptions,
  type PathParams,
  type PathRevisionOptions,
  type QueryOptions,
  type QueryValue,
  type SliceDataOptions,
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
