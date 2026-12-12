/**
 * Hostile-input hardening helpers, backed by `@factory/core`.
 */
export {
  MAX_INPUT_DEPTH,
  MAX_INPUT_ITEMS,
  MAX_STRING_LENGTH,
  SecurityError,
  assertBoundedString,
  assertSafeHeaderName,
  assertSafeHeaderValue,
  assertSafeKey,
  assertSafeKeys,
  assertSafePathParam,
  assertSafeStructure,
  isSafeKey,
  redactDeep,
  redactSecrets,
  safeErrorMessage,
} from "@factory/core/kits/apisguru-apis-gitlab.com-v3-swagger/security";
