/**
 * Semantic MCP server for the Azure Network Management API.
 *
 * The tool table, the strict Zod schemas and the hostile-input guard live in
 * `@factory/core`, shared with the SDK; this module re-exports them.
 */
export {
  MCP_SERVER,
  MCP_TOOLS,
  assertSafeMcpInput,
  createMcpServer,
  createMcpTools,
  type McpServer,
  type McpTextContent,
  type McpTool,
  type McpToolResult,
} from "@factory/core/kits/apisguru-apis-azure.com-network-virtualnetworkgateway-2018-10-01-swagger/mcp";
