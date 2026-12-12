/**
 * Hostile-input hardening helpers shared by the SDK client and the MCP server.
 *
 * The implementation lives in `@factory/core` so every generated package uses
 * the same rules; this module keeps the package's public import path stable.
 */
export {
  MAX_DEPTH,
  MAX_NODES,
  MAX_PARAM_LENGTH,
  MAX_STRING_LENGTH,
  UnsafeInputError,
  hasProtoPollution,
  nullProtoCopy,
  redactSecrets,
  safeHeaderName,
  safeHeaderValue,
  safeJsonPayload,
  safeOrigin,
  safePathParam,
} from "@factory/core/kits/apisguru-apis-amazonaws.com-wisdom-2020-10-19-openapi/wisdom-hardening";
