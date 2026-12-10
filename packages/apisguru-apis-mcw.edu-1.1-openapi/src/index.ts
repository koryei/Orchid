/**
 * Public entry point for the RGD SDK and MCP server.
 */
export {
  ALL_OPERATIONS,
  ApiError,
  RgdClient,
  SDK_ENDPOINTS,
  XDB_SOURCES,
  buildUrl,
  createClient,
  getOperation,
  pathParamNames,
} from "./client.js";

export type {
  ClientConfig,
  EndpointSpec,
  FetchLike,
  HttpMethod,
  Json,
  OperationSpec,
  Params,
  RequestOptions,
} from "./client.js";

export {
  MCP_TOOLS,
  callTool,
  createToolContext,
  defineTool,
  listTools,
} from "./mcp.js";

export type { McpTool, McpToolContext } from "./mcp.js";
