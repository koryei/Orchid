/**
 * Hand-written structural types for the Azure API Management NamedValue
 * resource (API version `2021-12-01-preview`).
 *
 * The upstream schema is referenced through relative `$ref`s that are not
 * shipped with the OpenAPI document, so these interfaces model the documented
 * wire shape without runtime validation overhead.
 */

/** Key/value metadata attached to a NamedValue. */
export interface NamedValueTags {
  [tag: string]: string;
}

/** Properties of a NamedValue as returned by the service. */
export interface NamedValueContractProperties {
  /** Human readable display name. */
  displayName?: string;
  /** Plain value, omitted when the entry is marked as a secret. */
  value?: string;
  /** Secret value, never returned by read operations. */
  secret?: boolean;
  /** Key Vault location when the value is backed by Key Vault. */
  keyVault?: {
    secretIdentifier?: string;
    identityClientId?: string;
  };
  /** Arbitrary tags. */
  tags?: NamedValueTags;
}

/** NamedValue entity returned by the service. */
export interface NamedValueContract {
  id?: string;
  name?: string;
  type?: string;
  properties?: NamedValueContractProperties;
}

/** Paged collection of NamedValue entities. */
export interface NamedValueCollection {
  value?: NamedValueContract[];
  nextLink?: string;
  count?: number;
}

/** Payload accepted by create-or-update. */
export interface NamedValueCreateContract {
  properties?: NamedValueContractProperties;
}

/** Payload accepted by update (PATCH). */
export interface NamedValueUpdateParameters {
  properties?: {
    displayName?: string;
    value?: string;
    tags?: NamedValueTags;
    keyVault?: {
      secretIdentifier?: string;
      identityClientId?: string;
    };
  };
}

/** Secret payload returned by the `listValue` action. */
export interface NamedValueSecretContract {
  value?: string;
}

/** Standard Azure Resource Manager error envelope. */
export interface ErrorResponse {
  error?: {
    code?: string;
    message?: string;
    details?: Array<{ code?: string; message?: string; target?: string }>;
  };
}
