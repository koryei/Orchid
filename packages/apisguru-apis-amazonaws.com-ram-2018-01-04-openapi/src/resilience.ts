/**
 * Retry, backoff and single-flight token refresh primitives for the RAM SDK.
 *
 * The implementation is shared through `@factory/core`; this module keeps the
 * package's public import path stable.
 */
export {
  BASE_BACKOFF_MS,
  MAX_BACKOFF_MS,
  computeBackoff,
  parseRetryAfter,
  type BackoffOptions,
} from "@factory/core/kits/apisguru-apis-amazonaws.com-ram-2018-01-04-openapi/backoff";
export {
  SingleFlightTokenRefresher,
  abortableSleep,
} from "@factory/core/kits/apisguru-apis-amazonaws.com-ram-2018-01-04-openapi/resilience";
