/**
 * Semantic MCP server for the Model Management API: one strict Zod-validated
 * tool per OpenAPI operation, generated from the shared `@factory/core` kit.
 */
export { MCP_SERVER, MCP_TOOLS, createMcpServer, createMcpTools } from "@factory/core/kits/apisguru-apis-azure.com-machinelearningservices-modelmanagement-2019-09-30-swagger/mcp-impl";
export type {
  McpServer,
  McpTextContent,
  McpTool,
  McpToolResult,
} from "@factory/core/kits/apisguru-apis-azure.com-machinelearningservices-modelmanagement-2019-09-30-swagger/mcp-types";
