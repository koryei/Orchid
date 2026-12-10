export {
  ApiError,
  GithubClient,
  SDK_ENDPOINTS,
  createClient,
  findEndpoint,
  parseRouteManifest,
  type ClientOptions,
  type EndpointSpec,
  type FetchLike,
  type PathValue,
  type QueryValue,
  type RequestOptions,
} from "./client";

export {
  MCP_SERVER,
  MCP_TOOLS,
  buildInputSchema,
  createMcpServer,
  createMcpTools,
  createTool,
  pathParamNames,
  toolName,
  type McpServer,
  type McpTextContent,
  type McpTool,
  type McpToolResult,
} from "./mcp";

export { ROUTE_MANIFEST } from "./routes";
