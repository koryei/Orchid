/**
 * Semantic MCP server for the Azure Event Grid management API.
 *
 * The tool catalogue, generated Zod input schemas and the handler pipeline are
 * implemented once in `@factory/core`; this module re-exports them under the
 * names this package publishes.
 */
export {
  EVENTGRID_MCP_SERVER as MCP_SERVER,
  EVENTGRID_MCP_TOOLS as MCP_TOOLS,
  createEventGridMcpServer as createMcpServer,
  createEventGridMcpTools as createMcpTools,
  type EventGridMcpServer as McpServer,
  type EventGridMcpTextContent as McpTextContent,
  type EventGridMcpTool as McpTool,
  type EventGridMcpToolResult as McpToolResult,
} from "@factory/core/eventgrid-mcp";
