/**
 * URL, path, query and header helpers for the SDK.
 *
 * The origin-locking implementation is shared through `@factory/core`, so this
 * module only re-exports it under the names the package and its tests use.
 */
export {
  appendQuery,
  assertNoControlChars,
  assertSafeHeader,
  assertSafeHeaders,
  encodePathParam,
  fillPath,
  normalizeBaseUrl,
  resolveSameOrigin,
} from "@factory/core/kits/apisguru-apis-amazonaws.com-codeguruprofiler-2019-07-18-openapi/url";
export type {
  QueryParams,
  QueryValue,
} from "@factory/core/kits/apisguru-apis-amazonaws.com-codeguruprofiler-2019-07-18-openapi/url";
