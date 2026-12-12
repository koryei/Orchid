/**
 * Single-flight credential refresh for the WorkSpaces SDK, re-exported from
 * the shared kit in `@factory/core`.
 */
export {
  DEFAULT_EXPIRY_SKEW_MS,
  SingleFlightCredentials,
  assertSafeCredentials,
  createAuthorizedFetch,
} from "@factory/core/kits/apisguru-apis-amazonaws.com-workspaces-2015-04-08-openapi/auth";

export type {
  AuthorizedFetchOptions,
  Credentials,
  CredentialsProvider,
  SingleFlightOptions,
} from "@factory/core/kits/apisguru-apis-amazonaws.com-workspaces-2015-04-08-openapi/auth";
