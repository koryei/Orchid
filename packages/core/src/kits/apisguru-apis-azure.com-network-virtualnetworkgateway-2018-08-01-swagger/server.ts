/**
 * Public MCP surface of the Azure Virtual Network Gateway kit: the generated
 * tool catalogue, the server factory and their contracts.
 */
export { MCP_SERVER, MCP_TOOLS, createMcpServer, createMcpTools } from "./mcp-tools";
export { inspectInput } from "./mcp-impl";
export type { McpServer, McpTextContent, McpTool, McpToolResult } from "./mcp-impl";
