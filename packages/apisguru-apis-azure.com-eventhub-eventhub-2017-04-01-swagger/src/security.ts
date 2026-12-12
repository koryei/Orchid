/**
 * Hostile-input hardening primitives shared by the SDK client and the MCP
 * server. The implementation lives in the shared `@factory/core` kit so other
 * generated packages can reuse the same fail-closed guards.
 */
export {
  CONTROL_CHARS,
  assertSafeJson,
  assertSafeKey,
  decodeQuietly,
  encodeSegment,
  guardPayload,
  normalizePath,
  parseBaseUrl,
  redactSecrets,
  sanitizeHeaderName,
  sanitizeHeaderValue,
} from "@factory/core/kits/apisguru-apis-azure.com-eventhub-eventhub-2017-04-01-swagger/security";
