/**
 * Public entry point for the Cloud Functions (v2beta) SDK and MCP server.
 */
export {
  ApiError,
  CloudFunctionsClient,
  DEFAULT_BASE_URL,
  SDK_ENDPOINTS,
  createClient,
} from "./client";
export type {
  AuthToken,
  CloudFunctionsClientConfig,
  EndpointSpec,
  RequestOptions,
  StandardQuery,
} from "./client";
export {
  MCP_TOOLS,
  callTool,
  createMcpServer,
  findTool,
  nameInputSchema,
  parentInputSchema,
  standardQuerySchema,
} from "./mcp";
export type { McpServer, McpTool } from "./mcp";
export type * from "./types";
