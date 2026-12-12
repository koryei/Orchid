/**
 * Semantic MCP server for the Spotify Web API: one tool per OpenAPI operation with a
 * strict Zod input schema generated from the path template.
 */
export {
  MCP_SERVER,
  MCP_TOOLS,
  createMcpServer,
  createMcpTools,
  type McpServer,
  type McpTextContent,
  type McpTool,
  type McpToolResult,
} from "@factory/core/kits/apisguru-apis-spotify.com-sonallux-2023.2.27-openapi/mcp";
