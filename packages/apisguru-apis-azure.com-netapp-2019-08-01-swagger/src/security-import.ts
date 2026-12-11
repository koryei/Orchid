/**
 * Public hardening surface of the SDK.
 *
 * Re-exports the exact validators the client and the MCP server apply to
 * untrusted input, so downstream consumers (and the red-team regression
 * suite) can reuse them without reaching into internal modules.
 */
export {
  MAX_HEADER_VALUE_LENGTH,
  MAX_INPUT_BYTES,
  MAX_INPUT_DEPTH,
  MAX_INPUT_NODES,
  MAX_INPUT_STRING,
  MAX_PATH_PARAM_LENGTH,
  SecurityError,
  SingleFlight,
  assertBoundedInput,
  assertSafeBaseUrl,
  isSafePathSegment,
  isUnsafeKey,
  redactSecrets,
  sanitizeHeaderName,
  sanitizeHeaderValue,
  sanitizeJsonValue,
  sanitizePathParam,
  sanitizeQueryParam,
} from "./security";

export { serializeBody } from "./placeholder";
export { assertNoSsrfHost } from "./security";
