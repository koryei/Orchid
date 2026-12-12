/**
 * Web-Standards HTTP core of the SDK (guards, redaction, path encoding and
 * error types), re-exported from `@factory/core` so the package keeps its
 * public import paths without duplicating the code.
 */
export {
  ApiError,
  MAX_NESTING_DEPTH,
  MAX_PAYLOAD_BYTES,
  MAX_QUERY_VALUE_LENGTH,
  MAX_RESPONSE_BYTES,
  RETRYABLE_STATUS,
  abortError,
  assertSafePayload,
  byteLength,
  encodePathParam,
  parseBody,
  redactSecrets,
  sanitizeHeader,
  sleep,
} from "@factory/core/kits/apisguru-apis-googleapis.com-authorizedbuyersmarketplace-v1-openapi/http";
