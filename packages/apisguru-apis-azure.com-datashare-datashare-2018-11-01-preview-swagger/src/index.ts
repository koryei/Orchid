/**
 * Public entry point of the DataShare SDK and MCP server package.
 */
export * from "./client";

export { INPUT_LIMITS, assertBoundedInput, boundedSchema, findInputViolation } from "./guard";

export {
  GUARDED_MCP_SERVER,
  GUARDED_MCP_TOOLS,
  MCP_SERVER,
  MCP_TOOLS,
  createGuardedMcpServer,
  createGuardedMcpTools,
  createMcpServer,
  createMcpTools,
  type McpServer,
  type McpTextContent,
  type McpTool,
  type McpToolResult,
} from "./mcp";
