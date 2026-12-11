/**
 * Public entry point of the Dataform v1beta1 SDK and semantic MCP server.
 */
export {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
} from "./client";
export type {
  ClientOptions,
  EndpointSpec,
  FetchLike,
  QueryValue,
  RequestOptions,
} from "./client";

export {
  MCP_SERVER,
  MCP_TOOLS,
  createMcpServer,
  createMcpTools,
} from "./mcp";
export type { McpServer, McpTextContent, McpTool, McpToolResult } from "./mcp";

export { ENDPOINT_ROWS, fillPath, pathParams } from "./endpoints/index";
export type { EndpointRow, PathParam } from "./endpoints/index";
