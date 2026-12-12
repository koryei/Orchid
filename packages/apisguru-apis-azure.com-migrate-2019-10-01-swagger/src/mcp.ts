/**
 * Semantic MCP server over the Azure Migrate V2 SDK.
 *
 * Every tool is generated from one row of the shared operation table, so the
 * tool catalogue always matches the SDK endpoint manifest.
 */
export {
  MAX_TOOL_INPUT_CHARS,
  MAX_TOOL_INPUT_DEPTH,
  MCP_SERVER,
  MCP_TOOLS,
  createMcpServer,
  createMcpTools,
  type McpServer,
  type McpTextContent,
  type McpTool,
  type McpToolResult,
} from "@factory/core/kits/apisguru-apis-azure.com-migrate-2019-10-01-swagger/mcp";
