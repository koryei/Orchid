/**
 * MCP server of the Azure Data Box Edge management API. The implementation is
 * shared through `@factory/core`; this module re-exports it.
 */
export {
  MCP_SERVER,
  MCP_TOOLS,
  SERVER_NAME,
  SERVER_VERSION,
  createMcpServer,
  createMcpTools,
  describeOperation,
  toolNameOf,
  toolSchemaFor,
} from "@factory/core/kits/apisguru-apis-azure.com-databoxedge-2019-08-01-swagger/mcp";

export type {
  McpServer,
  McpTextContent,
  McpTool,
  McpToolResult,
} from "@factory/core/kits/apisguru-apis-azure.com-databoxedge-2019-08-01-swagger/mcp";
