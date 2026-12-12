/**
 * Semantic MCP server for the httpbin.org HTTP testing service.
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to the SDK client. The schemas are
 * bounded (length, item count, key count, nesting depth) and every key is
 * screened against prototype pollution; the shared catalogue lives in the
 * `@factory/core` httpbin kit.
 */
export {
  MCP_SERVER,
  MCP_TOOLS,
  createMcpServer,
  createMcpTools,
} from "@factory/core/kits/apisguru-apis-httpbin.org-0.9.2-openapi/tools";

export type {
  McpServer,
  McpTextContent,
  McpTool,
  McpToolContext,
  McpToolResult,
} from "@factory/core/kits/apisguru-apis-httpbin.org-0.9.2-openapi/mcp-core";
