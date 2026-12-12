/**
 * Zero-dependency TypeScript SDK for the Azure CDN Management API
 * (`apisguru-apis-azure.com-cdn-2017-10-12-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 * Path parameters, header values, query names and JSON payloads are all
 * validated and sanitized before they reach the network.
 *
 * The request engine, the operation table and the input guards live in the
 * shared `@factory/core` kit so this package only declares its surface.
 */
export {
  ApiError,
  OrchidClient,
  buildClientUrl,
  createClient,
} from "@factory/core/kits/apisguru-apis-azure.com-cdn-2017-10-12-swagger/client-impl";
export {
  BODY_METHODS,
  SDK_ENDPOINTS,
} from "@factory/core/kits/apisguru-apis-azure.com-cdn-2017-10-12-swagger/endpoints";
export {
  encodeSegment,
  redactSecrets,
  sanitizeHeaderName,
  sanitizeHeaderValue,
  sanitizeJson,
  sanitizeQueryKey,
  sanitizeQueryValue,
} from "@factory/core/kits/apisguru-apis-azure.com-cdn-2017-10-12-swagger/guards";
export type {
  ApiMethod,
  ApiMethods,
  ApiParams,
  ApiVersionParams,
  ClientOptions,
  CustomDomainParams,
  EndpointParams,
  EndpointSpec,
  FetchLike,
  OperationMethod,
  OriginParams,
  ProfileParams,
  QueryValue,
  RequestOptions,
  ResourceGroupParams,
  SubscriptionParams,
} from "@factory/core/kits/apisguru-apis-azure.com-cdn-2017-10-12-swagger/api-params";
export type * from "@factory/core/kits/apisguru-apis-azure.com-cdn-2017-10-12-swagger/models";
