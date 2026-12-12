/**
 * Semantic MCP server for Amazon WorkSpaces (2015-04-08), re-exported from
 * the shared kit in `@factory/core`.
 */
export {
  MCP_TOOLS,
  callTool,
  findTool,
  getSharedClient,
  listTools,
} from "@factory/core/kits/apisguru-apis-amazonaws.com-workspaces-2015-04-08-openapi/mcp";

export type {
  McpTool,
  McpToolContext,
} from "@factory/core/kits/apisguru-apis-amazonaws.com-workspaces-2015-04-08-openapi/mcp";
