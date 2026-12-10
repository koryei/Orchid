/**
 * Public entry point for the Fun Generators Riddle SDK and MCP server.
 */
export { RiddleClient, RiddleApiError, SDK_ENDPOINTS, buildUrl } from "./client";
export type {
  CreateRiddleParams,
  GetRiddleParams,
  RandomRiddleParams,
  RequestOptions,
  Riddle,
  RiddleClientOptions,
  RiddleResponse,
  SdkEndpoint,
  SearchRiddleParams,
} from "./client";
export { MCP_TOOLS, MCP_TOOLS_BY_NAME, callMcpTool } from "./mcp";
export type { McpTool } from "./mcp";
