/**
 * Input hardening for the WorkSpaces SDK, re-exported from the shared kit in
 * `@factory/core`.
 */
export {
  MAX_BODY_DEPTH,
  MAX_HEADER_LENGTH,
  REDACTED,
  UnsafeInputError,
  assertSafeHeader,
  assertSafePathSegment,
  describeFailure,
  isReservedHeader,
  sanitizeHeaders,
  sanitizeJson,
  sanitizeText,
} from "@factory/core/kits/apisguru-apis-amazonaws.com-workspaces-2015-04-08-openapi/sanitize";
