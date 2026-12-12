/**
 * Hostile-input hardening primitives, re-exported from `@factory/core`.
 */
export {
  MAX_JSON_DEPTH,
  MAX_PAYLOAD_LENGTH,
  MAX_SEGMENT_LENGTH,
  REDACTED,
  SecurityError,
  assertNoPrototypePollution,
  assertPayloadSize,
  safeBaseUrl,
  safeHeaderName,
  safeHeaderValue,
  safeJsonParse,
  safeJsonStringify,
  safeScope,
  safeSegment,
  scrubSecrets,
} from "@factory/core/kits/apisguru-apis-azure.com-eventgrid-eventgrid-2019-02-01-preview-swagger/security";
