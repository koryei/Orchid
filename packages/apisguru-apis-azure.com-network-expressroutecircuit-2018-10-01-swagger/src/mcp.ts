/**
 * Semantic MCP server exposing every ExpressRoute circuit operation as a tool.
 *
 * Each tool is generated from the shared operation table: a strict Zod input
 * schema per row and a handler that calls the matching SDK method.
 */
export {
  MCP_SERVER,
  MCP_TOOLS,
  SERVER_NAME,
  SERVER_VERSION,
  createMcpServer,
  createMcpTools,
} from "@factory/core/kits/apisguru-apis-azure.com-network-expressroutecircuit-2018-10-01-swagger/mcp";

export type {
  McpServer,
  McpTextContent,
  McpTool,
  McpToolResult,
} from "@factory/core/kits/apisguru-apis-azure.com-network-expressroutecircuit-2018-10-01-swagger/mcp";
