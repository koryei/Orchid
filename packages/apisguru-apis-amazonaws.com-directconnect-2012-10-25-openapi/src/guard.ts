/**
 * Compatibility module: the defensive input helpers now live in
 * `@factory/core`, and this file keeps the package import path stable.
 */
export {
  MAX_MCP_INPUT_DEPTH,
  MAX_MCP_INPUT_NODES,
  MAX_MCP_STRING_LENGTH,
  MAX_PATH_LENGTH,
  MAX_PAYLOAD_DEPTH,
  REDACTED,
  assertBoundedInput,
  assertSafeHeader,
  assertSafePath,
  redactError,
  redactSecrets,
  sanitizePayload,
} from "@factory/core/kits/apisguru-apis-amazonaws.com-directconnect-2012-10-25-openapi/guard";
