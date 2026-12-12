/**
 * Single-flight OAuth token refresh middleware, re-exported from
 * `@factory/core` where the implementation is shared.
 */
export {
  SingleFlightTokenProvider,
  createAuthorizedFetch,
} from "@factory/core/kits/apisguru-apis-threatjammer.com-1.2.27-openapi/auth-core";
export type {
  AuthorizedFetchOptions,
  RefreshFn,
  TokenProvider,
  TokenProviderOptions,
  TokenState,
} from "@factory/core/kits/apisguru-apis-threatjammer.com-1.2.27-openapi/auth-core";
