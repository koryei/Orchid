/**
 * Semantic MCP server exposing every Virtual Network Gateway operation as a tool.
 *
 * Each tool is generated from the shared operation table: a strict Zod input
 * schema per row and a handler that calls the matching SDK operation.
 */
export {
  MCP_SERVER,
  MCP_TOOLS,
  SERVER_NAME,
  SERVER_VERSION,
  assertSafeToolInput,
  createMcpServer,
  createMcpTools,
} from "@factory/core/kits/apisguru-apis-azure.com-network-virtualnetworkgateway-2019-07-01-swagger/mcp";

export type {
  McpServer,
  McpTextContent,
  McpTool,
  McpToolResult,
} from "@factory/core/kits/apisguru-apis-azure.com-network-virtualnetworkgateway-2019-07-01-swagger/mcp";
