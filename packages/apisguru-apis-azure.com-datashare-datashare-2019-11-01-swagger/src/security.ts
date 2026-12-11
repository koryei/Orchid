/**
 * Re-exports of the shared Azure resource-provider guards from
 * `@factory/core`, under the names this SDK has always exposed.
 */
export {
  assertCleanHeaderValue as sanitizeHeaderValue,
  assertRequestHeaderName as assertHeaderName,
  assertSafeApiBaseUrl as assertSafeBaseUrl,
  assertSafeJsonPayload as assertSafeJson,
  assertSafePathSegment as assertSafePathValue,
  redactWithSecrets as redact,
  type RpQueryValue as QueryValue,
} from "@factory/core";
