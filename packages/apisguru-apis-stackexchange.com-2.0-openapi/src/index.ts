export {
  ApiError,
  SDK_ENDPOINTS,
  StackExchangeClient,
  createClient,
  endpointPathParams,
  resolvePath,
} from "./client";
export type {
  ClientOptions,
  EndpointSpec,
  FetchLike,
  PathValue,
  QueryValue,
  RequestParams,
} from "./client";

export {
  MCP_SERVER,
  MCP_TOOLS,
  buildInputSchema,
  createMcpServer,
  createMcpTools,
} from "./mcp";
export type { McpServer, McpTool, McpToolResult, McpTextContent, ToolInput } from "./mcp";

export { ENDPOINT_ROWS } from "./endpoints";
export type { EndpointRow } from "./endpoints";
