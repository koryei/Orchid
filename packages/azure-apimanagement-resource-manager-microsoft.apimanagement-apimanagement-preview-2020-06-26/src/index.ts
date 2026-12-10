/**
 * Public entry point for the Azure API Management Global Policy SDK and MCP server.
 */
export {
  ApiError,
  ApiManagementClient,
  SDK_ENDPOINTS,
  buildUrl,
  createClient,
} from "./client.js";

export type {
  ClientConfig,
  EndpointSpec,
  EntityTagResult,
  ErrorBody,
  ErrorResponse,
  FetchLike,
  HttpMethod,
  PolicyCollection,
  PolicyContract,
  PolicyDeleteOptions,
  PolicyExportFormat,
  PolicyGetOptions,
  PolicyWriteOptions,
} from "./client.js";

export { MCP_TOOLS, callTool, createToolContext, listTools } from "./mcp.js";

export type { McpTool, McpToolContext } from "./mcp.js";
