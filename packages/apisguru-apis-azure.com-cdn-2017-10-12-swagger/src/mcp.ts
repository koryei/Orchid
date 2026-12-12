/**
 * Semantic MCP server for the Azure CDN Management API: one strict
 * Zod-validated tool per OpenAPI operation, generated from the endpoint table.
 */
export {
  MCP_SERVER,
  MCP_TOOLS,
  createMcpServer,
  createMcpTools,
  inspectInput,
  type McpServer,
  type McpTextContent,
  type McpTool,
  type McpToolResult,
} from "@factory/core/kits/apisguru-apis-azure.com-cdn-2017-10-12-swagger/mcp-impl";
