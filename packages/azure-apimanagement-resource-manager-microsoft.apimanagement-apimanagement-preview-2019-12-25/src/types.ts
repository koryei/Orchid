/**
 * Hand-written TypeScript types modelling the Azure API Management
 * `2019-12-01-preview` tenant access and tenant configuration contracts.
 *
 * Every interface is closed with an index signature for forward-compatible
 * `additionalProperties` handling on the wire.
 */

/** An Azure resource identifier with ETag metadata. */
export interface Resource {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
}

/** Tenant access information contract (secrets omitted). */
export interface AccessInformationContract extends Resource {
  /** Access name for this tenant access: `access` or `gitAccess`. */
  readonly accessInformationType?: string;
  /** Was the key enabled. */
  readonly enabled?: boolean;
  /** Primary access key. Returned only for `listSecrets`. */
  readonly primaryKey?: string;
  /** Secondary access key. Returned only for `listSecrets`. */
  readonly secondaryKey?: string;
  /** Principal identifier assigned to this access. */
  readonly principalId?: string;
}

/** Parameters supplied to update tenant access information. */
export interface AccessInformationUpdateParameters {
  /** Was the key enabled. */
  readonly enabled?: boolean;
}

/** Azure API Management error body. */
export interface ErrorBody {
  readonly code?: string;
  readonly message?: string;
  readonly target?: string;
  readonly details?: readonly ErrorBody[];
  readonly innerError?: ErrorBody;
}

/** Azure API Management error response envelope. */
export interface ErrorResponse {
  readonly error?: ErrorBody;
}

/** Git configuration branch/commit description used for tenant configuration. */
export interface DeployConfigurationParameters {
  /** The name of the Git branch from which the configuration is to be deployed to the configuration database. */
  readonly branch: string;
  /** The value enforcing deleting subscriptions to products that are deleted in this update. */
  readonly force?: boolean;
}

/** Parameters supplied to save the configuration to the Git repository. */
export interface SaveConfigurationParameter {
  /** The name of the Git branch in which to commit the current configuration snapshot. */
  readonly branch: string;
  /** The value if true, the current configuration database is committed to the Git repository, even if the Git repository has newer changes that would be overwritten. */
  readonly force?: boolean;
}

/** Issue contract entry returned inside an operation result. */
export interface OperationResultLogItemContract {
  /** Identifier of the object involved in the operation. */
  readonly objectKey?: string;
  /** Action performed: Created, Updated, Deleted. */
  readonly action?: string;
  /** Type of the object involved: Api, Product, Subscription, ... */
  readonly objectType?: string;
}

/** Long-running operation result contract. */
export interface OperationResultContract extends Resource {
  /** Operation result identifier. */
  readonly resultInfo?: string;
  /** Started UTC time of the operation. */
  readonly started?: string;
  /** Updated UTC time of the operation. */
  readonly updated?: string;
  /** Status: Started, InProgress, Succeeded, Failed. */
  readonly status?: string;
  /** Error response describing why the operation failed. */
  readonly error?: ErrorResponse;
  /** Optional operation result log. */
  readonly actionLog?: readonly OperationResultLogItemContract[];
}

/** Tenant configuration sync state contract. */
export interface TenantConfigurationSyncStateContract extends Resource {
  /** The name of the Git branch in which the configuration is saved. */
  readonly branch?: string;
  /** The SHA of the commit in the configuration database. */
  readonly commitId?: string;
  /** The date and time the configuration was last synchronized. */
  readonly configurationChangeDate?: string;
  /** If true, there are newer configuration changes in the Git repository. */
  readonly isExport?: boolean;
  /** If true, there are pending configuration changes that were not committed. */
  readonly isGitEnabled?: boolean;
  /** The SHA of the commit in the Git repository. */
  readonly syncDate?: string;
}
