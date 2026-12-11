/**
 * Wire types for the Azure API Management Groups API (2023-05-01-preview).
 * Only the shapes needed by the SDK surface are modelled; unknown members are
 * preserved through index signatures so responses remain forward compatible.
 */

/** Properties shared by every group contract. */
export interface GroupContractProperties {
  displayName: string;
  description?: string;
  type?: string;
  externalId?: string;
  builtIn?: boolean;
  [key: string]: unknown;
}

/** A group entity returned by the management plane. */
export interface GroupContract {
  id?: string;
  name?: string;
  type?: string;
  properties?: GroupContractProperties;
  [key: string]: unknown;
}

/** Paged collection of groups. */
export interface GroupCollection {
  value?: GroupContract[];
  count?: number;
  nextLink?: string;
  [key: string]: unknown;
}

/** Payload accepted when creating or replacing a group. */
export interface GroupCreateParameters {
  properties: {
    displayName: string;
    description?: string;
    type?: string;
    externalId?: string;
  };
}

/** Payload accepted when patching a group. */
export interface GroupUpdateParameters {
  properties?: {
    displayName?: string;
    description?: string;
    type?: string;
    externalId?: string;
  };
}

/** A developer portal user entity. */
export interface UserContract {
  id?: string;
  name?: string;
  type?: string;
  properties?: Record<string, unknown>;
  [key: string]: unknown;
}

/** Paged collection of users belonging to a group. */
export interface UserCollection {
  value?: UserContract[];
  count?: number;
  nextLink?: string;
  [key: string]: unknown;
}

/** Error envelope returned by the management plane. */
export interface ApiErrorBody {
  code?: string;
  message?: string;
  statusCode?: number;
  details?: unknown[];
  [key: string]: unknown;
}

/** Query options accepted by the group listing operations. */
export interface ListQueryOptions {
  filter?: string;
  top?: number;
  skip?: number;
}
