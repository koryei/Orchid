/**
 * Semantic MCP server for the Azure Batch Management API: one strict
 * Zod-validated tool per OpenAPI operation, generated from the endpoint table
 * of the shared `@factory/core` kit.
 */
export {
  MCP_SERVER,
  MCP_TOOLS,
  createMcpServer,
  createMcpTools,
  inspectInput,
} from "@factory/core/kits/apisguru-apis-azure.com-batch-batchmanagement-2019-08-01-swagger/mcp-impl";
export type {
  McpServer,
  McpTextContent,
  McpTool,
  McpToolResult,
} from "@factory/core/kits/apisguru-apis-azure.com-batch-batchmanagement-2019-08-01-swagger/mcp-types";
