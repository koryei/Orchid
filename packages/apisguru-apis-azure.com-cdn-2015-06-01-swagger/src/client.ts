/**
 * Zero-dependency TypeScript SDK for the Azure CDN Management API
 * (`apisguru-apis-azure.com-cdn-2015-06-01-swagger`).
 *
 * Built exclusively on Web Standards: `fetch`, `URL`, `Headers` and
 * `AbortController`. The request engine, route table, models and guards live
 * in the shared `@factory/core` kit, so this module only declares the typed
 * surface of the 29 OpenAPI operations.
 */
import {
  OrchidClientBase,
  createClient as createBaseClient,
} from "@factory/core/kits/apisguru-apis-azure.com-cdn-2015-06-01-swagger/client-impl";
import type {
  ApiVersionParams,
  ClientOptions,
  CustomDomainParams,
  EndpointParams,
  JsonObject,
  JsonValue,
  OriginParams,
  ProfileParams,
  RequestOptions,
  ResourceGroupParams,
  SubscriptionParams,
} from "@factory/core/kits/apisguru-apis-azure.com-cdn-2015-06-01-swagger/api-params";
import type {
  CheckNameAvailabilityInput,
  CheckNameAvailabilityOutput,
  CustomDomain,
  CustomDomainListResult,
  CustomDomainParameters,
  Endpoint,
  EndpointListResult,
  LoadParameters,
  OperationListResult,
  Origin,
  OriginListResult,
  OriginParameters,
  Profile,
  ProfileListResult,
  PurgeParameters,
  SsoUri,
  ValidateCustomDomainInput,
  ValidateCustomDomainOutput,
} from "@factory/core/kits/apisguru-apis-azure.com-cdn-2015-06-01-swagger/models";

export {
  ApiError,
} from "@factory/core/kits/apisguru-apis-azure.com-cdn-2015-06-01-swagger/api-params";
export {
  SDK_ENDPOINTS,
} from "@factory/core/kits/apisguru-apis-azure.com-cdn-2015-06-01-swagger/endpoints";
export {
  CONTROL_CHARACTER,
  FORBIDDEN_KEYS,
  MAX_JSON_DEPTH,
  assertSafeJson,
  redactSecrets,
  sanitizeHeaderName,
  sanitizeHeaderValue,
} from "@factory/core/kits/apisguru-apis-azure.com-cdn-2015-06-01-swagger/guards";
export type {
  ApiVersionParams,
  ClientOptions,
  CustomDomainParams,
  EndpointParams,
  EndpointSpec,
  FetchLike,
  JsonObject,
  JsonValue,
  OriginParams,
  ProfileParams,
  QueryValue,
  RequestOptions,
  ResourceGroupParams,
  SubscriptionParams,
} from "@factory/core/kits/apisguru-apis-azure.com-cdn-2015-06-01-swagger/api-params";
export type * from "@factory/core/kits/apisguru-apis-azure.com-cdn-2015-06-01-swagger/models";

/** Typed operation methods, one per OpenAPI operation. */
export interface OrchidClientMethods {
  nameAvailabilityCheckNameAvailability(
    params: ApiVersionParams & { body: CheckNameAvailabilityInput },
    options?: RequestOptions
  ): Promise<CheckNameAvailabilityOutput>;
  operationsList(params?: ApiVersionParams, options?: RequestOptions): Promise<OperationListResult>;
  profilesListBySubscriptionId(
    params: SubscriptionParams,
    options?: RequestOptions
  ): Promise<ProfileListResult>;
  profilesListByResourceGroup(
    params: ResourceGroupParams,
    options?: RequestOptions
  ): Promise<ProfileListResult>;
  profilesDeleteIfExists(
    params: ProfileParams,
    options?: RequestOptions
  ): Promise<JsonValue | undefined>;
  profilesGet(params: ProfileParams, options?: RequestOptions): Promise<Profile>;
  profilesUpdate(
    params: ProfileParams & { body: JsonObject },
    options?: RequestOptions
  ): Promise<Profile>;
  profilesCreate(
    params: ProfileParams & { body: JsonObject },
    options?: RequestOptions
  ): Promise<Profile>;
  endpointsListByProfile(
    params: ProfileParams,
    options?: RequestOptions
  ): Promise<EndpointListResult>;
  endpointsDeleteIfExists(
    params: EndpointParams,
    options?: RequestOptions
  ): Promise<JsonValue | undefined>;
  endpointsGet(params: EndpointParams, options?: RequestOptions): Promise<Endpoint>;
  endpointsUpdate(
    params: EndpointParams & { body: JsonObject },
    options?: RequestOptions
  ): Promise<Endpoint>;
  endpointsCreate(
    params: EndpointParams & { body: JsonObject },
    options?: RequestOptions
  ): Promise<Endpoint>;
  customDomainsListByEndpoint(
    params: EndpointParams,
    options?: RequestOptions
  ): Promise<CustomDomainListResult>;
  customDomainsDeleteIfExists(
    params: CustomDomainParams,
    options?: RequestOptions
  ): Promise<JsonValue | undefined>;
  customDomainsGet(params: CustomDomainParams, options?: RequestOptions): Promise<CustomDomain>;
  customDomainsUpdate(
    params: CustomDomainParams & { body: CustomDomainParameters },
    options?: RequestOptions
  ): Promise<JsonValue | undefined>;
  customDomainsCreate(
    params: CustomDomainParams & { body: CustomDomainParameters },
    options?: RequestOptions
  ): Promise<CustomDomain>;
  endpointsLoadContent(
    params: EndpointParams & { body: LoadParameters },
    options?: RequestOptions
  ): Promise<JsonValue | undefined>;
  originsListByEndpoint(params: EndpointParams, options?: RequestOptions): Promise<OriginListResult>;
  originsDeleteIfExists(
    params: OriginParams,
    options?: RequestOptions
  ): Promise<JsonValue | undefined>;
  originsGet(params: OriginParams, options?: RequestOptions): Promise<Origin>;
  originsUpdate(
    params: OriginParams & { body: OriginParameters },
    options?: RequestOptions
  ): Promise<Origin>;
  originsCreate(
    params: OriginParams & { body: OriginParameters },
    options?: RequestOptions
  ): Promise<Origin>;
  endpointsPurgeContent(
    params: EndpointParams & { body: PurgeParameters },
    options?: RequestOptions
  ): Promise<JsonValue | undefined>;
  endpointsStart(params: EndpointParams, options?: RequestOptions): Promise<Endpoint | undefined>;
  endpointsStop(params: EndpointParams, options?: RequestOptions): Promise<Endpoint | undefined>;
  endpointsValidateCustomDomain(
    params: EndpointParams & { body: ValidateCustomDomainInput },
    options?: RequestOptions
  ): Promise<ValidateCustomDomainOutput>;
  profilesGenerateSsoUri(params: ProfileParams, options?: RequestOptions): Promise<SsoUri>;
}

/** Typed Azure CDN client: the shared engine plus the typed operation surface. */
export type OrchidClient = OrchidClientBase & OrchidClientMethods;

/** Constructor of the typed client. */
export const OrchidClient: new (options?: ClientOptions) => OrchidClient =
  OrchidClientBase as unknown as new (options?: ClientOptions) => OrchidClient;

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return createBaseClient(options) as OrchidClient;
}
