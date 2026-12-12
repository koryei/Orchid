/**
 * Hostile-input hardening re-exported from `@factory/core`.
 */
export {
  SingleFlightTokenProvider,
  UnsafeInputError,
  assertSafeHeader,
  assertSafePathSegment,
  hardenPayload,
  isSafePath,
  redactSecrets,
} from "@factory/core/kits/apisguru-apis-amazonaws.com-ds-2015-04-16-openapi/security";
export type {
  PayloadLimits,
  TokenProvider,
} from "@factory/core/kits/apisguru-apis-amazonaws.com-ds-2015-04-16-openapi/security";
