/**
 * MCP server for the Marketcheck Cars API: one semantic tool per OpenAPI
 * operation, generated from the shared core kit's table-driven rows.
 */
export {
  MCP_SERVER,
  MCP_TOOLS,
  TOOL_ROWS,
  createMcpServer,
  createMcpTools,
} from "@factory/core/kits/apisguru-apis-apigee.net-marketcheck-cars-2.01-openapi/mcp-tools";
export type {
  McpServer,
  McpTextContent,
  McpTool,
  McpToolResult,
} from "@factory/core/kits/apisguru-apis-apigee.net-marketcheck-cars-2.01-openapi/mcp-core";
