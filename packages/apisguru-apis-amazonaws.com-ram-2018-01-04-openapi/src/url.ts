/**
 * Origin-locked URL construction for the RAM SDK.
 *
 * The implementation is shared through `@factory/core`; this module keeps the
 * package's public import path stable.
 */
export {
  appendQuery,
  resolveSameOrigin,
  stripFragment,
} from "@factory/core/kits/apisguru-apis-amazonaws.com-ram-2018-01-04-openapi/url";
