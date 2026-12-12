/**
 * Semantic MCP server, shared from `@factory/core`.
 *
 * One tool per operation, each with a generated strict Zod envelope schema and
 * a handler wired to the SDK client.
 */
export {
  MCP_TOOLS,
  callTool,
  findTool,
  getSharedClient,
  listTools,
} from "@factory/core/kits/apisguru-apis-amazonaws.com-securityhub-2018-10-26-openapi/mcp";

export type { McpTool } from "@factory/core/kits/apisguru-apis-amazonaws.com-securityhub-2018-10-26-openapi/mcp";
