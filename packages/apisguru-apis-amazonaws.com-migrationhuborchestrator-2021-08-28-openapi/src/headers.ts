/**
 * Header-injection guards.
 *
 * Header names and values are attacker-influenced (callers pass custom
 * headers), so CRLF sequences, control characters and invalid token
 * characters are rejected before a `Headers` object is built. The
 * implementation lives in @factory/core.
 */
export {
  assertSafeHeader,
  assertSafeHeaderName,
  assertSafeHeaderValue,
} from "@factory/core/kits/apisguru-apis-amazonaws.com-migrationhuborchestrator-2021-08-28-openapi/guards";
