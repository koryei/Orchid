/**
 * Public entry point of the AWS Route 53 Recovery Readiness SDK and MCP server.
 */

export * from "./client";

export {
  MCP_SERVER,
  MCP_TOOLS,
  createMcpServer,
  createMcpTools,
  inputSchemaFor,
  methodName,
  toolName,
  type McpServer,
  type McpTextContent,
  type McpTool,
  type McpToolResult,
} from "./mcp";
