/**
 * Semantic MCP server for the Azure Event Hubs API: one strict Zod-validated
 * tool per OpenAPI operation, generated from the route table so the schemas
 * and handlers never drift from the SDK surface.
 *
 * The generator lives in the shared `@factory/core` kit; this module only
 * binds it to this package's client.
 */
import { MCP_SERVER, MCP_TOOLS, createMcpServer, createMcpTools } from "@factory/core/kits/apisguru-apis-azure.com-eventhub-eventhub-2017-04-01-swagger/mcp-impl";

export { MCP_SERVER, MCP_TOOLS, createMcpServer, createMcpTools };
export type {
  McpServer,
  McpTextContent,
  McpTool,
  McpToolResult,
} from "@factory/core/kits/apisguru-apis-azure.com-eventhub-eventhub-2017-04-01-swagger/mcp-impl";
