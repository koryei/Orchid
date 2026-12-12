/**
 * Semantic MCP server for the Microsoft Custom Vision Training API.
 *
 * The tool table, the bounded-input guard and the Zod schema builders live in
 * `@factory/core`; this file is the package's public surface.
 */

export {
  MCP_SERVER,
  MCP_TOOLS,
  createMcpServer,
  createMcpTools,
} from "@factory/core/kits/apisguru-apis-microsoft.com-cognitiveservices-training-3.1-openapi/mcp";

export type {
  McpServer,
  McpTextContent,
  McpTool,
  McpToolResult,
} from "@factory/core/kits/apisguru-apis-microsoft.com-cognitiveservices-training-3.1-openapi/mcp";
