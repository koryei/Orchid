/**
 * Structural input guards for the MCP tool surface, shared through
 * `@factory/core` so every generated MCP server behaves the same way.
 */
export {
  MAX_MCP_INPUT_BYTES,
  MAX_TOKEN_LENGTH,
  MCP_MAX_DEPTH,
  assertSafeMcpInput,
  isSafeIdentifier,
  parseToolInput,
} from "@factory/core/mcp-input-guard";
