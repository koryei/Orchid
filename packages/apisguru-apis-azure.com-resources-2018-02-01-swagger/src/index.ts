export {
  ApiError,
  ResourceManagementClient,
  ROWS,
  SDK_ENDPOINTS,
  createClient,
} from "./client.js";

export {
  assertSafeHeader,
  assertSafePayload,
  buildPath,
  parseRetryAfter,
  redactSecrets,
  sanitizePathParam,
} from "@factory/core/kits/apisguru-apis-azure.com-resources-2018-02-01-swagger/guards";

export type { ResourceManagementApi } from "@factory/core/kits/apisguru-apis-azure.com-resources-2018-02-01-swagger/types";

export * from "./types.js";

export { MCP_TOOLS, createTools, findTool, type McpTool } from "./mcp.js";

export {
  HARDENED_MCP_TOOLS,
  MAX_INPUT_CHARS,
  assertSafeToolInput,
  findHardenedTool,
  guardTool,
} from "./mcp-guard.js";
