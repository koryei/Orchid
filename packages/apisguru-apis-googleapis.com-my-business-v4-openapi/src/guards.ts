/**
 * Re-export of the shared hostile-input guards, kept so importers of this
 * module keep a stable entry point.
 */
export {
  DEFAULT_MAX_JSON_DEPTH,
  FORBIDDEN_KEYS,
  assertSafeBaseUrl,
  assertSafePath,
  assertSafePayload,
  redactSecrets,
  sanitizeHeaderName,
  sanitizeHeaderValue,
  sanitizePathSegment,
} from "@factory/core/kits/apisguru-apis-googleapis.com-my-business-v4-openapi/guards";
