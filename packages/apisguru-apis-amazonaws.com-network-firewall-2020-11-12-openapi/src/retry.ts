/**
 * Retry policy for Network Firewall API calls.
 *
 * A `Retry-After` header may be delta-seconds or an HTTP-date; both are
 * honoured, clamped, and fall back to capped exponential backoff.
 */
export {
  DEFAULT_BACKOFF_MS,
  MAX_BACKOFF_MS,
  MAX_RETRY_AFTER_MS,
  parseRetryAfter,
  retryDelay,
} from "@factory/core/kits/apisguru-apis-amazonaws.com-network-firewall-2020-11-12-openapi/retry";
