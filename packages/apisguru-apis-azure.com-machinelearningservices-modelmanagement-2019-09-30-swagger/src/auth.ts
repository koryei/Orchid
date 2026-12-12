/**
 * Single-flight OAuth bearer-token plumbing for the Model Management SDK,
 * provided by the shared `@factory/core` kit.
 */
export {
  SingleFlightTokenSource,
  createAuthenticatedFetch,
} from "@factory/core/kits/apisguru-apis-azure.com-machinelearningservices-modelmanagement-2019-09-30-swagger/auth";
export type {
  AuthenticatedFetch,
  AuthenticatedFetchOptions,
  TokenProvider,
  TokenRequestContext,
  TokenSourceOptions,
} from "@factory/core/kits/apisguru-apis-azure.com-machinelearningservices-modelmanagement-2019-09-30-swagger/auth";
