/**
 * Semantic MCP server for the Azure Logic Apps API: one strict Zod tool per
 * OpenAPI operation, built from the shared endpoint table and metadata.
 */
import { OrchidClient } from "./client";
import { createMcpServer, createMcpTools } from "@factory/core/kits/apisguru-apis-azure.com-logic-2015-08-01-preview-swagger/mcp-core";

export { createMcpServer, createMcpTools };
export type {
  McpServer,
  McpTextContent,
  McpTool,
  McpToolResult,
} from "@factory/core/kits/apisguru-apis-azure.com-logic-2015-08-01-preview-swagger/mcp-core";

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS = createMcpTools(new OrchidClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER = createMcpServer(new OrchidClient());
