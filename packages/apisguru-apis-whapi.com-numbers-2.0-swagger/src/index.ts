/**
 * Public entry point for the William Hill Numbers API SDK and MCP server.
 */
export {
  ApiError,
  NumbersClient,
  SDK_ENDPOINTS,
  createClient,
  fillPath,
  type Call,
  type ClientOptions,
  type EndpointSpec,
  type FetchLike,
  type GenerateIntegersParams,
  type NumbersErrorDetail,
  type NumbersErrorResponse,
  type NumbersSuccessResponse,
  type PathParams,
  type QueryValue,
} from "./client";

export {
  MCP_SERVER,
  MCP_TOOLS,
  createMcpServer,
  createMcpTools,
  generateIntegersSchema,
  type McpServer,
  type McpTextContent,
  type McpTool,
  type McpToolResult,
} from "./mcp";
