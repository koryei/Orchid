/**
 * Hardened security primitives, now shared through `@factory/core`.
 *
 * Kept as a stable module path for existing relative imports.
 */
export {
  ASC_DEFAULT_JSON_LIMITS as DEFAULT_JSON_LIMITS,
  ASC_REDACTED as REDACTED,
  AscSingleFlight as SingleFlight,
  ascAssertHeaderName as assertHeaderName,
  ascAssertJsonBudget as assertJsonBudget,
  ascAssertQueryKey as assertQueryKey,
  ascEncodePathSegment as encodePathSegment,
  ascRedactDeep as redactDeep,
  ascRedactSecrets as redactSecrets,
  ascSanitizeHeaderValue as sanitizeHeaderValue,
  ascSanitizeJsonValue as sanitizeJsonValue,
  type AscJsonLimits as JsonLimits,
} from "@factory/core";
