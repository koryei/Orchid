/**
 * TypeScript shapes for the Azure API Management NamedValue API
 * (`2019-12-01-preview`).
 */

/** A `keyVault` reference used by a NamedValue. */
export interface KeyVaultContract {
  /** Key identifier of the secret in the key vault. */
  secretIdentifier?: string;
  /** Client id of the identity used to read the secret. */
  identityClientId?: string;
}

/** Base fields shared by every NamedValue representation. */
export interface NamedValueEntityBase {
  /** Unique name of the NamedValue. */
  displayName?: string;
  /** Details of the secret stored in a key vault. */
  keyVault?: KeyVaultContract;
  /** Tags assigned to the NamedValue. */
  tags?: string[];
  /** Whether the value is a secret. */
  secret?: boolean;
}

/** Payload accepted when creating or updating a NamedValue. */
export interface NamedValueCreateContract extends NamedValueEntityBase {
  /** Plain value of the NamedValue (write-only for secret values). */
  value?: string;
}

/** Payload accepted when updating an existing NamedValue. */
export interface NamedValueUpdateParameters extends NamedValueEntityBase {
  /** New plain value of the NamedValue. */
  value?: string;
}

/** A NamedValue as returned by the service. */
export interface NamedValueContract extends NamedValueEntityBase {
  /** Resource identifier of the NamedValue. */
  id?: string;
  /** Resource name of the NamedValue. */
  name?: string;
  /** Resource type, `Microsoft.ApiManagement/service/namedValues`. */
  type?: string;
  /** Entity state version used for optimistic concurrency. */
  etag?: string;
  /** Properties of the NamedValue. */
  properties?: NamedValueCreateContract;
}

/** Paged collection of NamedValues. */
export interface NamedValueCollection {
  /** Current page of NamedValue entities. */
  value?: NamedValueContract[];
  /** Link to the next page, when more results are available. */
  nextLink?: string;
  /** Total number of records, when requested by the service. */
  count?: number;
}

/** Response of the `listValue` operation: the secret value of a NamedValue. */
export interface PropertyValueContract {
  /** The secret value, returned only for this operation. */
  value?: string;
  /** Entity identifier the value belongs to. */
  id?: string;
}

/** Error body returned by the management plane. */
export interface ErrorResponse {
  /** Machine readable error code. */
  code?: string;
  /** Human readable error message. */
  message?: string;
}
