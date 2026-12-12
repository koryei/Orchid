/**
 * Semantic MCP server for the GitLab v3 API, backed by `@factory/core`.
 */
export {
  MCP_SERVER,
  MCP_TOOLS,
  createMcpServer,
  createMcpTools,
} from "@factory/core/kits/apisguru-apis-gitlab.com-v3-swagger/mcp";
export type {
  McpServer,
  McpTextContent,
  McpTool,
  McpToolResult,
} from "@factory/core/kits/apisguru-apis-gitlab.com-v3-swagger/mcp";
