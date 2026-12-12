/**
 * Semantic MCP server for the Azure Content Moderator API: one strict
 * Zod-validated tool per OpenAPI operation, generated from the endpoint table.
 */
export {
  MCP_SERVER,
  MCP_TOOLS,
  createMcpServer,
  createMcpTools,
  type McpServer,
} from "@factory/core/kits/apisguru-apis-azure.com-cognitiveservices-contentmoderator-1.0-swagger/mcp";
export {
  MAX_INPUT_ARRAY,
  MAX_INPUT_DEPTH,
  MAX_INPUT_STRING,
  assertSafeInput,
  redactMessage,
  type McpTextContent,
  type McpTool,
  type McpToolResult,
} from "@factory/core/kits/apisguru-apis-azure.com-cognitiveservices-contentmoderator-1.0-swagger/mcp-kit";
