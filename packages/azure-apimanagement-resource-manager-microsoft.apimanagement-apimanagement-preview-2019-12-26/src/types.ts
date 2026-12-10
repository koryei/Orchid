/**
 * Hand-written TypeScript models for the Azure API Management OpenID Connect
 * Provider resource (API version 2019-12-01-preview).
 *
 * The OpenAPI document references external `definitions.json` fragments, so the
 * shapes below are transcribed from the Azure REST API reference. Every field is
 * optional because API Management omits unset properties from responses.
 */

/** Base shape shared by every Azure Resource Manager tracked resource. */
export interface ResourceBase {
  /** Fully qualified resource ID, e.g. `/subscriptions/.../openidConnectProviders/contoso`. */
  readonly id?: string;
  /** Resource name. */
  readonly name?: string;
  /** Resource type, always `Microsoft.ApiManagement/service/openidConnectProviders`. */
  readonly type?: string;
  /** Resource ETag, used for optimistic concurrency. */
  readonly etag?: string;
}

/** Mutable properties of an OpenID Connect Provider. */
export interface OpenidConnectProviderProperties {
  /** Friendly name of the OpenID Connect Provider. */
  readonly displayName?: string;
  /** Human readable description of the provider. */
  readonly description?: string;
  /** Metadata endpoint of the identity provider. */
  readonly metadataEndpoint?: string;
  /** Client ID of the application registered with the identity provider. */
  readonly clientId?: string;
  /** Client secret of the application registered with the identity provider. */
  readonly clientSecret?: string;
}

/** A single OpenID Connect Provider as returned by the service. */
export interface OpenidConnectProviderContract extends ResourceBase {
  /** Provider properties. */
  readonly properties?: OpenidConnectProviderProperties;
}

/** Request body for `OpenIdConnectProvider_CreateOrUpdate` (PUT). */
export interface OpenidConnectProviderContractRequest {
  /** Properties to set on the OpenID Connect Provider. */
  readonly properties?: OpenidConnectProviderProperties;
}

/** Request body for `OpenIdConnectProvider_Update` (PATCH). */
export interface OpenidConnectProviderUpdateContract {
  /** Properties to patch on the OpenID Connect Provider. */
  readonly properties?: OpenidConnectProviderProperties;
}

/** Response body of `OpenIdConnectProvider_ListSecrets`. */
export interface ClientSecretContract {
  /** Client secret for the OpenID Connect Provider. */
  readonly clientSecret?: string;
}

/** Paged collection of OpenID Connect Providers. */
export interface OpenIdConnectProviderCollection {
  /** Page of OpenID Connect Provider resources. */
  readonly value?: OpenidConnectProviderContract[];
  /** Link to the next page, when the collection is paged. */
  readonly nextLink?: string;
  /** Total number of resources across all pages. */
  readonly count?: number;
}

/** A single error detail entry. */
export interface ErrorField {
  /** Machine readable error code. */
  readonly code?: string;
  /** Human readable error message. */
  readonly message?: string;
  /** Field or resource the error refers to. */
  readonly target?: string;
}

/** Structured error returned by API Management. */
export interface ErrorResponse {
  /** Top-level error code, e.g. `ResourceNotFound`. */
  readonly code?: string;
  /** Human readable error message. */
  readonly message?: string;
  /** Additional error details. */
  readonly details?: ErrorField[];
  /** Inner error carrying the raw service payload. */
  readonly innerError?: ErrorField;
}
