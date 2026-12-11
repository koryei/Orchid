/**
 * Hostile-input hardening, shared from `@factory/core`.
 *
 * Re-exported under the names this package has always used so existing
 * consumers keep working.
 */
export {
  MAX_INPUT_DEPTH,
  MAX_INPUT_NODES,
  MAX_INPUT_STRING,
  UnsafeInputError,
  assertBoundedValue,
  assertSafeHeader,
  createTokenRefresher,
  redactBody,
  redactSecrets,
} from "@factory/core";

export type { BoundOptions, TokenRefresher } from "@factory/core";
