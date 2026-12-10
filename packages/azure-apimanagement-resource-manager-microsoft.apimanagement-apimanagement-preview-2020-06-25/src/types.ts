/**
 * Wire types for the Azure API Management tenant entity operations
 * (API version `2020-06-01-preview`).
 *
 * Types are hand-written from the OpenAPI document definitions and only cover
 * the shapes that this package actually sends or receives.
 */

/** Access information for the management or git endpoint of the service. */
export interface AccessInformationContract {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly properties?: AccessInformationProperties;
}

/** Non-secret properties of an access information entity. */
export interface AccessInformationProperties {
  readonly enabled?: boolean;
  readonly primaryKey?: string;
  readonly secondaryKey?: string;
}

/** Paged collection of access information entities. */
export interface AccessInformationCollection {
  readonly value: AccessInformationContract[];
  readonly count?: number;
  readonly nextLink?: string;
}

/** Payload used to create (PUT) tenant access information. */
export interface AccessInformationCreateParameters {
  readonly properties?: AccessInformationProperties;
}

/** Payload used to update (PATCH) tenant access information. */
export interface AccessInformationUpdateParameters {
  readonly properties?: AccessInformationProperties;
}

/** Access information including the secret keys. */
export interface AccessInformationSecretsContract {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly primaryKey?: string;
  readonly secondaryKey?: string;
  readonly enabled?: boolean;
}

/** Git deploy / save / validate parameters. */
export interface DeployConfigurationParameters {
  readonly branch: string;
  readonly force?: boolean;
}

/** Git save parameters. */
export interface SaveConfigurationParameter {
  readonly branch: string;
  readonly force?: boolean;
}

/** A single step recorded while a long running configuration operation ran. */
export interface OperationResultLogItemContract {
  readonly objectType?: string;
  readonly action?: string;
  readonly objectKey?: string;
}

/** Error details attached to a failed operation result. */
export interface ErrorResponseBody {
  readonly code?: string;
  readonly message?: string;
  readonly details?: ReadonlyArray<ErrorResponseBody>;
}

/** Result of a long running tenant configuration operation. */
export interface OperationResultContract {
  readonly id?: string;
  readonly status?: string;
  readonly actionLog?: ReadonlyArray<OperationResultLogItemContract>;
  readonly error?: ErrorResponseBody;
  readonly started?: string;
  readonly updated?: string;
  readonly resultInfo?: string;
}

/** Synchronization state between the configuration database and the git repository. */
export interface TenantConfigurationSyncStateContract {
  readonly branch?: string;
  readonly commitId?: string;
  readonly isExport?: boolean;
  readonly isSynced?: boolean;
  readonly isGitEnabled?: boolean;
  readonly syncDate?: string;
  readonly configurationChangeDate?: string;
  readonly lastOperationId?: string;
}

/** Result of a `HEAD` conditional request. */
export interface EntityTagResult {
  readonly etag?: string;
}
