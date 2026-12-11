/**
 * Zero-dependency TypeScript SDK for the Oxford Dictionaries API
 * (`apisguru-apis-oxforddictionaries.com-1.11.0-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 * Path parameters are traversal-checked, header values are CRLF-checked, the
 * request origin is pinned to the configured base URL and bearer tokens are
 * validated before they are sent.
 */
export {
  ApiError,
  OxfordDictionariesClient,
  SDK_ENDPOINTS,
  createClient,
  parseRetryAfter,
} from "./impl";
export * from "./types";
