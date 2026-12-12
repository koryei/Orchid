/**
 * Semantic MCP server for the Azure Search Service API.
 *
 * The tool catalogue, the strict per-operation Zod schemas and the server
 * object are shared code from `@factory/core`; this file re-exports them so
 * the package keeps only its domain schemas.
 */
export {
  MCP_SERVER,
  MCP_TOOLS,
  assertNoPollution,
  boundedString,
  buildInputSchema,
  createMcpServer,
  createMcpTools,
  errorResult,
  mcpToolName,
  safeRecord,
  textResult,
  type McpServer,
  type McpTextContent,
  type McpTool,
  type McpToolResult,
} from "@factory/core/kits/apisguru-apis-azure.com-search-searchservice-2017-11-11-preview-swagger/mcp";
