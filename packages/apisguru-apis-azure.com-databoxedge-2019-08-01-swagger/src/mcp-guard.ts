/**
 * MCP-facing hardening layer: every tool schema runs the bounded guard first.
 * Shared through `@factory/core`.
 */
export {
  HARDENED_MCP_SERVER,
  HARDENED_MCP_TOOLS,
  createHardenedMcpServer,
  createHardenedMcpTools,
  hardenTool,
} from "@factory/core/kits/apisguru-apis-azure.com-databoxedge-2019-08-01-swagger/mcp-guard";
