/**
 * TypeScript types for the Azure API Management Identity Provider API
 * (`2023-03-01-preview`).
 *
 * Derived from the OpenAPI 3.0 document
 * `specs/valid/azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2023-03-6.json`.
 */

/** Free-form JSON object used where the specification keeps an open object. */
export type JsonObject = Record<string, unknown>;

/** Supported identity provider flavours. */
export type IdentityProviderType = "facebook" | "google" | "microsoft" | "twitter" | "aad" | "aadB2C";

/** Arm resource envelope shared by every API Management resource. */
export interface ArmResource {
  id?: string;
  name?: string;
  type?: string;
}

/** Error body returned by every failing management-plane response. */
export interface ErrorResponse {
  code?: string;
  message?: string;
  target?: string;
  details?: ErrorResponse[] | null;
  innerError?: JsonObject | null;
}

/** Identity provider configuration as returned by the service. */
export interface IdentityProviderContract extends ArmResource {
  properties?: IdentityProviderProperties;
}

/** Mutable properties of an identity provider. */
export interface IdentityProviderProperties {
  identityProviderType?: IdentityProviderType;
  signinTenant?: string;
  allowedTenants?: string[];
  authority?: string;
  clientId?: string;
  clientSecret?: string;
  passwordResetPolicyName?: string;
  profileEditingPolicyName?: string;
  signupPolicyName?: string;
  type?: IdentityProviderType;
}

/** Body for `PUT .../identityProviders/{identityProviderName}`. */
export interface IdentityProviderCreateContract extends ArmResource {
  properties?: IdentityProviderCreateProperties;
}

/** Creation properties, `clientSecret` is mandatory when creating. */
export interface IdentityProviderCreateProperties extends IdentityProviderProperties {
  clientSecret: string;
}

/** Body for `PATCH .../identityProviders/{identityProviderName}`. */
export interface IdentityProviderUpdateParameters extends ArmResource {
  properties?: IdentityProviderUpdateProperties;
}

/** Patchable identity provider properties. */
export interface IdentityProviderUpdateProperties {
  clientId?: string;
  clientSecret?: string;
  identityProviderType?: IdentityProviderType;
  type?: IdentityProviderType;
  allowedTenants?: string[];
  authority?: string;
  signinTenant?: string;
  passwordResetPolicyName?: string;
  profileEditingPolicyName?: string;
  signupPolicyName?: string;
}

/** Paged list of identity providers. */
export interface IdentityProviderList {
  value?: IdentityProviderContract[];
  nextLink?: string;
  count?: number;
}

/** Response body of `POST .../identityProviders/{identityProviderName}/listSecrets`. */
export interface ClientSecretContract {
  clientSecret?: string;
}
