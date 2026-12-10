/**
 * Entity shapes for the Azure API Management identity provider API
 * (`2019-12-01-preview`).
 *
 * The OpenAPI document references external definition files; these interfaces
 * mirror the documented wire contract using only optional, structurally typed
 * members so unknown service additions never break consumers.
 */

/** Error payload returned by Azure Resource Manager on failure. */
export interface ErrorResponse {
  code?: string;
  message?: string;
  target?: string;
  details?: ErrorResponse[];
}

/** Identity provider configuration properties. */
export interface IdentityProviderContractProperties {
  /** Client id of the application in the external identity provider. */
  clientId?: string;
  /** Client secret of the application in the external identity provider. */
  clientSecret?: string;
  /** Identity provider type, for example `facebook`, `google`, `microsoft`, `twitter`, `aad`, `aadB2C`. */
  type?: string;
  /** List of allowed JWT audiences. */
  allowedTenants?: string[];
  /** OpenID Connect discovery endpoint hostname for AAD or AAD B2C. */
  authority?: string;
  /** Tenant to use instead of the common endpoint when signing in. */
  signinTenant?: string;
  /** Password reset policy name, only applicable to AAD B2C. */
  passwordResetPolicyName?: string;
  /** Profile editing policy name, only applicable to AAD B2C. */
  profileEditingPolicyName?: string;
  /** Sign-in policy name, only applicable to AAD B2C. */
  signinPolicyName?: string;
  /** Sign-up policy name, only applicable to AAD B2C. */
  signupPolicyName?: string;
}

/** Identity provider resource representation. */
export interface IdentityProviderContract {
  id?: string;
  name?: string;
  type?: string;
  properties?: IdentityProviderContractProperties;
}

/** Paged collection of identity providers. */
export interface IdentityProviderList {
  value?: IdentityProviderContract[];
  nextLink?: string;
}

/** Payload accepted when creating or updating an identity provider. */
export interface IdentityProviderCreateContract {
  properties?: IdentityProviderContractProperties;
}

/** Payload accepted when patching an identity provider. */
export interface IdentityProviderUpdateParameters {
  properties?: IdentityProviderContractProperties;
}

/** Client secret material returned by the `listSecrets` action. */
export interface ClientSecretContract {
  /** Client secret of the identity provider application. */
  clientSecret?: string;
}
