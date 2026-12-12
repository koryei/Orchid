/**
 * Hostile-input hardening, shared from `@factory/core`.
 *
 * Kept as a package-local entry point so consumers can import the guards from
 * the package while the implementation lives once in the shared kit.
 */
export {
  MAX_PAYLOAD_DEPTH,
  MAX_PAYLOAD_NODES,
  REDACTED,
  assertSafeHeader,
  assertSafeHeaders,
  assertSafeKey,
  assertSafePathValue,
  assertSafePayload,
  expandPathTemplate,
  redactSecrets,
  redactText,
  resolveSameOriginPath,
  sanitizeJson,
} from "@factory/core/kits/apisguru-apis-amazonaws.com-securityhub-2018-10-26-openapi/guards";
