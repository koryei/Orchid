/**
 * Shared hardening primitives re-exported from the `@factory/core` kit so
 * consumers of this package keep a single import surface.
 */
export {
  CONTROL_CHARACTER,
  FORBIDDEN_KEYS,
  MAX_JSON_DEPTH,
  assertSafeJson,
  redactSecrets,
  sanitizeHeaderName,
  sanitizeHeaderValue,
} from "@factory/core/kits/apisguru-apis-azure.com-cdn-2015-06-01-swagger/guards";
