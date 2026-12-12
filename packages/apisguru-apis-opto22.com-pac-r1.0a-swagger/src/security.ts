/**
 * Hardening primitives of the PAC Control SDK, shared through `@factory/core`.
 * Every check is linear-time, so hostile input can never turn a validation
 * into a denial-of-service.
 */
export {
  MAX_ARRAY_LENGTH,
  MAX_INPUT_DEPTH,
  MAX_INPUT_NODES,
  MAX_PATH_SEGMENT_LENGTH,
  MAX_RESPONSE_BYTES,
  MAX_STRING_LENGTH,
  assertSafeCredential,
  assertSafeDepth,
  assertSafeHeaderName,
  assertSafeHeaderValue,
  assertSafePathSegment,
  assertSafeQueryKey,
  assertSameOrigin,
  redactSecrets,
  sanitizeJson,
} from "@factory/core/kits/apisguru-apis-opto22.com-pac-r1.0a-swagger/security";
