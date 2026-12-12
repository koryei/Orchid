/**
 * Public entry point of the IP Messaging SDK and MCP server.
 *
 * Everything is re-exported from the runtime modules (`./sdk`, `./mcp`) plus the
 * shared type kit, so a consumer imports one module.
 */
export * from "./sdk";
export {
  MAX_ARG_BYTES,
  MAX_ARG_DEPTH,
  MAX_ARG_LIST,
  MAX_ARG_SHORT,
  MAX_ARG_TEXT,
  MAX_ARG_TOKEN,
  MCP_TOOLS,
  assertSafeArgs,
  callTool,
  channelListSchema,
  createMcpServer,
  emptyInputSchema,
  findTool,
  serviceListSchema,
} from "./mcp";
export type { McpServer, McpTool } from "./mcp";
export type * from "./types";
