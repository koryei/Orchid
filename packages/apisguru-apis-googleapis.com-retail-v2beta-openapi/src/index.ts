/**
 * Public entry point of the Vertex AI Search for Retail API (v2beta) package:
 * the zero-dependency SDK client, its endpoint manifest and the semantic MCP server.
 */
export { ApiError, RetailClient, SDK_ENDPOINTS, createClient } from "./client";
export type {
  ClientOptions,
  EndpointSpec,
  FetchLike,
  JsonObject,
  PathValue,
  QueryValue,
  RequestOptions,
} from "./client";
export { MCP_SERVER, MCP_TOOLS, createMcpServer, createMcpTools } from "./mcp";
export type { McpServer, McpTextContent, McpTool, McpToolResult } from "./mcp";
