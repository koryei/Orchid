/**
 * Public entry point of the Azure Site Recovery SDK package.
 */

export {
  ApiError,
  API_BASE_PATH,
  createClient,
  encodePathValue,
  OrchidClient,
  pathParamNames,
  SDK_ENDPOINTS,
} from "./client";

export type {
  ClientOptions,
  EndpointRow,
  EndpointSpec,
  FetchLike,
  OperationInput,
  PathParams,
  QueryValue,
} from "./client";

export { callTool, createMcpServer, MCP_TOOL_NAMES, MCP_TOOLS, schemaForPath } from "./mcp";

export type { McpQueryValue, McpServer, McpTool, ToolInput } from "./mcp";

export { API_VERSION, BASE_PATH, fullPath, ROWS } from "./endpoints";

export type { Row } from "./endpoints";
