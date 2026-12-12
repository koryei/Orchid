/**
 * Re-export of the hardening helpers, which now live in `@factory/core`.
 */

export {
  FORBIDDEN_KEYS,
  encodePathValue,
  isBlockedHost,
  redactSecrets,
  sanitizeBody,
  sanitizeHeaderName,
  sanitizeHeaderValue,
  sanitizeQueryEntries,
} from "@factory/core/kits/apisguru-apis-onsched.com-setup-v1-openapi/security";
export type { PathScalar, QueryScalar } from "@factory/core/kits/apisguru-apis-onsched.com-setup-v1-openapi/security";
