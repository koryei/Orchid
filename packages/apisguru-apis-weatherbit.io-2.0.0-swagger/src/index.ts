export {
  API_VERSION,
  ApiError,
  DEFAULT_BASE_URL,
  SDK_ENDPOINTS,
  WeatherbitClient,
  createClient,
} from "./client.ts";
export type { ApiResponse, ClientOptions, EndpointManifestEntry, RequestParams } from "./client.ts";

export {
  operationIdOf,
  rowParamNames,
  splitPath,
  staticPath,
  templateNames,
  templatePath,
} from "./endpoints/index.ts";
export type { EndpointRow, ParamValue } from "./endpoints/index.ts";

export { MCP_TOOLS, createMcpServer, getTool } from "./mcp.ts";
export type { McpTool, McpToolContent, McpToolResult } from "./mcp.ts";
