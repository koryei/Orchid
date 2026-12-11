/**
 * Type definitions for the Azure API Management NamedValue resource manager
 * API (`2022-09-01-preview`).
 *
 * Shapes mirror `definitions.json` of the upstream OpenAPI document but are
 * declared locally so the SDK stays zero-dependency.
 */

/** Key Vault reference backing a named value. */
export interface KeyVaultContractCreateProperties {
  /** Secret identifier of the Key Vault secret, e.g. `https://kv.vault.azure.net/secrets/name`. */
  secretIdentifier?: string;
  /** Nullable identity client id used to access the secret. */
  identityClientId?: string | null;
}

/** Key Vault reference as returned by the service. */
export interface KeyVaultContractProperties extends KeyVaultContractCreateProperties {
  /** Last time the Key Vault secret was refreshed (ISO-8601). */
  lastStatus?: {
    code?: string;
    message?: string;
    timeStampUtc?: string;
  } | null;
}

/** A named value as returned by the service (secrets are never included). */
export interface NamedValueContract {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  properties?: {
    displayName?: string;
    value?: string;
    secret?: boolean;
    tags?: string[];
    provisioningState?: string;
    keyVault?: KeyVaultContractProperties | null;
  };
}

/** Paginated collection of named values. */
export interface NamedValueCollection {
  value?: NamedValueContract[];
  count?: number;
  nextLink?: string;
}

/** Named value secret payload returned by `listValue`. */
export interface NamedValueSecretContract {
  value?: string;
}

/** Request payload for `createOrUpdate`. */
export interface NamedValueCreateContract {
  properties: {
    displayName: string;
    value?: string;
    secret?: boolean;
    tags?: string[];
    keyVault?: KeyVaultContractCreateProperties | null;
  };
}

/** Request payload for `update`. */
export interface NamedValueUpdateParameters {
  properties?: {
    displayName?: string;
    value?: string;
    tags?: string[];
    keyVault?: KeyVaultContractCreateProperties | null;
  };
}

/** Azure resource-manager error envelope. */
export interface ErrorResponse {
  error?: {
    code?: string;
    message?: string;
    details?: ErrorResponse[];
  };
}

/** Result of a `HEAD` tag query or any response carrying an `ETag`. */
export interface EntityTagResult {
  /** Opaque current entity state version, when the service returned one. */
  etag?: string;
  /** Status code of the response. */
  status: number;
}

/** Query filters accepted by `listByService`. */
export interface ListNamedValuesQuery {
  /** OData filter expression over `tags` and `displayName`. */
  filter?: string;
  /** Number of records to return. */
  top?: number;
  /** Number of records to skip. */
  skip?: number;
  /** When true only named values whose Key Vault refresh failed are returned. */
  isKeyVaultRefreshFailed?: boolean;
}
