/**
 * OAuth 2.0 client-credentials token provider with single-flight refresh.
 *
 * The provider, its retry policy and the 401 refresh wrapper are shared code
 * living in `@factory/core`; this module is the package's public surface.
 */
export {
  OAuthError,
  SingleFlightTokenProvider,
  createOAuthFetch,
} from "@factory/core/oauth-provider";

export type {
  OAuthTokenConfig,
  TokenFetch,
  TokenProvider,
  TokenResponse,
} from "@factory/core/oauth-provider";
