/** Public surface of the ID4i SDK and MCP server. */
export {
  ApiError,
  DEFAULT_BASE_URL,
  ENDPOINT_ROWS,
  Id4iClient,
  SDK_ENDPOINTS,
  createClient,
  encodePathSegment,
  findEndpoint,
} from "./client";
export type {
  AuthToken,
  CallOptions,
  EndpointRow,
  EndpointSpec,
  Id4iClientConfig,
  RequestOptions,
} from "./client";
export { MCP_TOOLS, buildInputSchema, callTool, createMcpServer, findTool, toCallOptions, toolName } from "./mcp";
export type { McpServer, McpTool, ToolArgs } from "./mcp";
