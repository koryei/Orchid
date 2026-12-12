/**
 * Fail-closed input hardening, shared through @factory/core.
 *
 * Every rejection message names the offending field, never its value, so
 * credentials cannot leak into error messages or logs.
 */
export {
  UnsafeInputError,
  hasControlChars,
  isBlockedKey,
  redactSecretText as redactSecrets,
  sanitizeHeaders,
  singleFlight,
  stripUnsafeKeys,
  type SingleFlight,
} from "@factory/core/kits/apisguru-apis-amazonaws.com-ce-2017-10-25-openapi/cost-explorer";
