/**
 * Semantic MCP server for Amazon Elastic Container Registry (2015-09-21).
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 */
export {
  MCP_TOOLS,
  callTool,
  findTool,
  getSharedClient,
  listTools,
} from "@factory/core/kits/apisguru-apis-amazonaws.com-ecr-2015-09-21-openapi/mcp";
export type {
  McpTool,
  McpToolContext,
} from "@factory/core/kits/apisguru-apis-amazonaws.com-ecr-2015-09-21-openapi/mcp";
