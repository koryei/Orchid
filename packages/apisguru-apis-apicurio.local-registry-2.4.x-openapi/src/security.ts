/**
 * Hardening primitives used by the SDK client and the MCP server.
 *
 * They live in the shared `@factory/core` kit so several packages can reuse
 * the same header, path, query and JSON guards.
 */
export {
  MAX_BODY_BYTES,
  MAX_JSON_DEPTH,
  MAX_OBJECT_KEYS,
  MAX_QUERY_VALUE_LENGTH,
  SecurityError,
  assertBodySize,
  assertNoPrototypePollution,
  assertSafeHeaderName,
  assertSafeHeaderValue,
  assertSafePathParam,
  assertSafeQueryKey,
  assertSafeQueryValue,
  boundedJsonIssue,
  redactAuthTokens,
  redactSecrets,
  sensitiveHeaderValues,
  stripPollutionInPlace,
} from "@factory/core/kits/apisguru-apis-apicurio.local-registry-2.4.x-openapi/guards";

export {
  TokenCache,
  type Clock,
} from "@factory/core/kits/apisguru-apis-apicurio.local-registry-2.4.x-openapi/token-cache";
