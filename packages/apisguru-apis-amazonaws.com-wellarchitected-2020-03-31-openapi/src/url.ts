/**
 * Origin-locked URL helpers, shared from `@factory/core`.
 *
 * Re-exported under the names this package has always used so existing
 * consumers keep working.
 */
export {
  appendQueryParams as appendQuery,
  encodePathParam,
  fillPathTemplate as fillPath,
  isUnsafePathSegment,
  resolveOriginLocked as resolveSameOrigin,
  splitTemplate,
} from "@factory/core";

export type {
  HttpQueryParams as QueryParams,
  HttpQueryValue as QueryValue,
  TemplateParts,
} from "@factory/core";
