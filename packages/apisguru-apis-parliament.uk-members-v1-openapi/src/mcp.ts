/**
 * Semantic MCP server for the UK Parliament Members API.
 *
 * The tool table, the generated Zod schemas and the handlers live in
 * `@factory/core`; this module re-exports them as the package entry point.
 */
export {
  MCP_SERVER,
  MCP_TOOLS,
  createMcpServer,
  createMcpTools,
} from "@factory/core/kits/apisguru-apis-parliament.uk-members-v1-openapi/mcp";
export type {
  McpServer,
  McpTextContent,
  McpTool,
  McpToolResult,
} from "@factory/core/kits/apisguru-apis-parliament.uk-members-v1-openapi/mcp";
