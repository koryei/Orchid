/**
 * Semantic MCP server for the MariaDB management API. The tool catalogue and
 * its generated Zod schemas live in the shared `@factory/core` kit.
 */
export {
  MCP_SERVER,
  MCP_TOOLS,
  createMcpServer,
  createMcpTools,
} from "@factory/core/kits/apisguru-apis-azure.com-mariadb-2018-06-01-swagger/mcp-impl";
export type {
  McpServer,
  McpTextContent,
  McpTool,
  McpToolResult,
} from "@factory/core/kits/apisguru-apis-azure.com-mariadb-2018-06-01-swagger/mcp-impl";
export type { ClientOptions } from "@factory/core/kits/apisguru-apis-azure.com-mariadb-2018-06-01-swagger/api-params";
