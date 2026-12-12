/**
 * Hostile-input hardening primitives re-exported from the shared kit so the
 * package keeps one import site for its guards.
 */
export {
  MAX_INPUT_DEPTH,
  MAX_INPUT_KEYS,
  MAX_PARAM_LENGTH,
  REDACTED,
  assertHeaderSafe,
  assertPlainKey,
  defineOwn,
  isSafeBaseUrl,
  isSafePath,
  measureInput,
  redactText,
  redactValue,
  safeErrorMessage,
  safeParam,
} from "@factory/core/kits/apisguru-apis-collegefootballdata.com-4.4.12-openapi/sanitize";
