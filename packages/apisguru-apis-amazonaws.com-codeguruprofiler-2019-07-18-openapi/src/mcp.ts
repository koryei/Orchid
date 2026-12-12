/**
 * Semantic MCP server for the Amazon CodeGuru Profiler API (2019-07-18).
 *
 * Every OpenAPI operation is exposed as exactly one MCP tool with a strict Zod
 * input schema and an executable handler wired to the SDK client. The tool
 * catalogue and its schema assembly are shared through `@factory/core`.
 */
export {
  MCP_TOOLS,
  callTool,
  exceedsDepth,
  findTool,
  getSharedClient,
  listTools,
  reservedKeysOf,
} from "@factory/core/kits/apisguru-apis-amazonaws.com-codeguruprofiler-2019-07-18-openapi/mcp";
export type { McpTool } from "@factory/core/kits/apisguru-apis-amazonaws.com-codeguruprofiler-2019-07-18-openapi/mcp";
