/** Semantic MCP server exposing every operation of the Climate FieldView API. */
export {
  MCP_SERVER,
  MCP_TOOLS,
  createMcpServer,
  createMcpTools,
} from "@factory/core/kits/apisguru-apis-climate.com-4.0.11-openapi/mcp";
export type { McpServer } from "@factory/core/kits/apisguru-apis-climate.com-4.0.11-openapi/mcp";
export type {
  McpTextContent,
  McpTool,
  McpToolResult,
} from "@factory/core/kits/apisguru-apis-climate.com-4.0.11-openapi/mcp-schemas";
