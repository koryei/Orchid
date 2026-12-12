/**
 * Semantic MCP server of the Azure MySQL SDK: one tool per OpenAPI operation,
 * generated from the shared route table with strict Zod input schemas.
 */
import { MySqlClient } from "@factory/core/kits/apisguru-apis-azure.com-mysql-2017-12-01-swagger/client-impl";
import {
  createMcpServer,
  createMcpTools,
} from "@factory/core/kits/apisguru-apis-azure.com-mysql-2017-12-01-swagger/mcp-impl";

export {
  createMcpServer,
  createMcpTools,
  type McpServer,
  type McpTextContent,
  type McpTool,
  type McpToolResult,
} from "@factory/core/kits/apisguru-apis-azure.com-mysql-2017-12-01-swagger/mcp-impl";

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS = createMcpTools(new MySqlClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER = createMcpServer(new MySqlClient());
