/**
 * Transport primitives of the SDK, re-exported from `@factory/core`.
 *
 * The implementation is shared with the other Training packages; this module
 * keeps the package-local import path stable.
 */
export {
  API_KEY_HEADER,
  DEFAULT_BASE_URL,
  RETRYABLE_STATUS,
  ApiError,
  appendQuery,
  assertSafeKeys,
  backoffDelay,
  encodeBody,
  imageForm,
  parseBody,
  resolveUrl,
  retryDelay,
  sanitizeHeaderName,
  sanitizePathParam,
  sanitizeHeaderValue,
  sleep,
  toArrayBuffer,
} from "@factory/core/kits/apisguru-apis-microsoft.com-cognitiveservices-training-2.2-openapi/transport";
