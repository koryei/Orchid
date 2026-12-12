/**
 * Hardened execution layer for the MCP tools.
 */
export {
  CredentialRefresher,
  GUARDED_TOOLS,
  MAX_TOOL_INPUT_CHARS,
  findGuardedTool,
  guardTool,
  safeHeaders,
} from "@factory/core/kits/apisguru-apis-amazonaws.com-comprehendmedical-2018-10-30-openapi/guarded";

export type { GuardedTool } from "@factory/core/kits/apisguru-apis-amazonaws.com-comprehendmedical-2018-10-30-openapi/guarded";
