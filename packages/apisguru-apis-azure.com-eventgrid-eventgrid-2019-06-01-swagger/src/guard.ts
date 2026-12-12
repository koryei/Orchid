/**
 * Hostile-input guards re-exported from `@factory/core`.
 *
 * The bounded-JSON walk, prototype-pollution rejection and guarded Zod wrappers
 * are shared by every generated package, so they live in core and this module
 * only keeps the historical import path working.
 */
export {
  assertBoundedValue,
  assertSafeHeader,
  redactBody,
  redactSecrets,
  UnsafeInputError,
  type BoundOptions,
} from "@factory/core/guarded-input";
