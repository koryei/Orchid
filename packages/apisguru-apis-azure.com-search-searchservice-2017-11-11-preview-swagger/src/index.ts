/**
 * Public surface of the Azure Search Service SDK and MCP server.
 *
 * Everything is re-exported from the two entry points so a consumer imports
 * either `./client` (zero-dependency SDK) or `./mcp` (Zod tool surface).
 */
export * from "./client";
export {
  MCP_SERVER,
  MCP_TOOLS,
  createMcpServer,
  createMcpTools,
  type McpServer,
  type McpTextContent,
  type McpTool,
  type McpToolResult,
} from "./mcp";
