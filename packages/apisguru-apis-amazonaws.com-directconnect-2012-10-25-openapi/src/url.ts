/**
 * Compatibility module: origin-locked URL construction now lives in
 * `@factory/core`, and this file keeps the package import path stable.
 */
export {
  appendQuery,
  resolveSameOrigin,
} from "@factory/core/kits/apisguru-apis-amazonaws.com-directconnect-2012-10-25-openapi/url";
