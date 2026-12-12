/**
 * Data transfer objects, enums and client option types of the DataShare SDK.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
}

/** Query parameters shared by every operation. */
export interface Opt {
  apiVersion?: string;
}

/** Query parameters of the paged list operations. */
export type Pager = Opt & { skipToken?: string };

/** Common path parameters of the account scoped operations. */
export interface AccountScope {
  subscriptionId: string;
  resourceGroupName: string;
  accountName: string;
  apiVersion?: string;
}

/** Path parameters of the share subscription scoped operations. */
export interface ShareSubscriptionScope extends AccountScope {
  shareSubscriptionName: string;
}

/** Path parameters of the share scoped operations. */
export interface ShareScope extends AccountScope {
  shareName: string;
}

/** Provisioning state shared by most DataShare resources. */
export type ProvisioningState = "Succeeded" | "Creating" | "Deleting" | "Moving" | "Failed";

/** Kind of a share. */
export type ShareKind = "CopyBased" | "InPlace";

/** Status of a share subscription. */
export type ShareSubscriptionStatus = "Active" | "Revoked" | "SourceDeleted" | "Revoking";

/** Status of an invitation. */
export type InvitationStatus = "Pending" | "Accepted" | "Rejected" | "Withdrawn";

/** Synchronization mode used by triggers and snapshot sync. */
export type SynchronizationMode = "Incremental" | "FullSync";

/** Kind discriminator of a data set. */
export type DataSetKind =
  | "Blob"
  | "Container"
  | "BlobFolder"
  | "AdlsGen2FileSystem"
  | "AdlsGen2Folder"
  | "AdlsGen2File"
  | "AdlsGen1Folder"
  | "AdlsGen1File"
  | "KustoCluster"
  | "KustoDatabase"
  | "SqlDBTable"
  | "SqlDWTable";

/** State of a long running operation. */
export type OperationStatus = "Accepted" | "InProgress" | "TransientFailure" | "Succeeded" | "Failed" | "Canceled";

/** Error body returned by the DataShare resource provider. */
export interface DataShareErrorInfo {
  readonly code?: string;
  readonly message?: string;
  readonly target?: string;
  readonly details?: readonly DataShareErrorInfo[];
}

/** Top level error envelope of the DataShare resource provider. */
export interface DataShareError {
  readonly error?: DataShareErrorInfo;
}

/** Base data transfer object for proxy resources. */
export interface ProxyDto {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
}

/** Base data transfer object for default (tracked) resources. */
export interface DefaultDto extends ProxyDto {
  readonly location?: string;
  readonly tags?: Record<string, string>;
}

/** Managed identity of an account. */
export interface Identity {
  readonly principalId?: string;
  readonly tenantId?: string;
  readonly type?: "SystemAssigned";
}

/** Account property bag. */
export interface AccountProperties {
  readonly createdAt?: string;
  readonly provisioningState?: ProvisioningState;
  readonly userEmail?: string;
  readonly userName?: string;
}

/** An account data transfer object. */
export interface Account extends DefaultDto {
  readonly identity?: Identity;
  readonly properties?: AccountProperties;
}

/** Update parameters for accounts. */
export interface AccountUpdateParameters {
  readonly tags?: Record<string, string>;
}

/** List response for accounts. */
export interface AccountList {
  readonly value: readonly Account[];
  readonly nextLink?: string;
}

/** Share subscription property bag. */
export interface ShareSubscriptionProperties {
  readonly createdAt?: string;
  readonly invitationId: string;
  readonly providerEmail?: string;
  readonly providerName?: string;
  readonly providerTenantName?: string;
  readonly provisioningState?: ProvisioningState;
  readonly shareDescription?: string;
  readonly shareKind?: ShareKind;
  readonly shareName?: string;
  readonly shareSubscriptionStatus?: ShareSubscriptionStatus;
  readonly shareTerms?: string;
  readonly userEmail?: string;
  readonly userName?: string;
}

/** A share subscription data transfer object. */
export interface ShareSubscription extends ProxyDto {
  readonly properties: ShareSubscriptionProperties;
}

/** List response for share subscriptions. */
export interface ShareSubscriptionList {
  readonly value: readonly ShareSubscription[];
  readonly nextLink?: string;
}

/** Share property bag. */
export interface ShareProperties {
  readonly createdAt?: string;
  readonly description?: string;
  readonly provisioningState?: ProvisioningState;
  readonly shareKind?: ShareKind;
  readonly terms?: string;
  readonly userEmail?: string;
  readonly userName?: string;
}

/** A share data transfer object. */
export interface Share extends ProxyDto {
  readonly properties?: ShareProperties;
}

/** List response for shares. */
export interface ShareList {
  readonly value: readonly Share[];
  readonly nextLink?: string;
}

/** A data set data transfer object. */
export interface DataSet extends ProxyDto {
  readonly kind: DataSetKind;
}

/** List response for data sets. */
export interface DataSetList {
  readonly value: readonly DataSet[];
  readonly nextLink?: string;
}

/** A data set mapping data transfer object. */
export interface DataSetMapping extends ProxyDto {
  readonly kind: DataSetKind;
}

/** List response for data set mappings. */
export interface DataSetMappingList {
  readonly value: readonly DataSetMapping[];
  readonly nextLink?: string;
}

/** Invitation property bag. */
export interface InvitationProperties {
  readonly invitationId?: string;
  readonly invitationStatus?: InvitationStatus;
  readonly respondedAt?: string;
  readonly sentAt?: string;
  readonly targetActiveDirectoryId?: string;
  readonly targetEmail?: string;
  readonly targetObjectId?: string;
  readonly userEmail?: string;
  readonly userName?: string;
}

/** An invitation data transfer object. */
export interface Invitation extends ProxyDto {
  readonly properties?: InvitationProperties;
}

/** List response for invitations. */
export interface InvitationList {
  readonly value: readonly Invitation[];
  readonly nextLink?: string;
}

/** Consumer invitation property bag. */
export interface ConsumerInvitationProperties {
  readonly dataSetCount?: number;
  readonly description?: string;
  readonly invitationId: string;
  readonly invitationStatus?: InvitationStatus;
  readonly location?: string;
  readonly providerEmail?: string;
  readonly providerName?: string;
  readonly providerTenantName?: string;
  readonly respondedAt?: string;
  readonly sentAt?: string;
  readonly shareName?: string;
  readonly termsOfUse?: string;
  readonly userEmail?: string;
  readonly userName?: string;
}

/** A consumer invitation data transfer object. */
export interface ConsumerInvitation extends ProxyDto {
  readonly properties: ConsumerInvitationProperties;
}

/** List response for consumer invitations. */
export interface ConsumerInvitationList {
  readonly value: readonly ConsumerInvitation[];
  readonly nextLink?: string;
}

/** Properties of a consumer source data set. */
export interface ConsumerSourceDataSetProperties {
  readonly dataSetId?: string;
  readonly dataSetLocation?: string;
  readonly dataSetName?: string;
  readonly dataSetPath?: string;
  readonly dataSetType?: DataSetKind;
}

/** A consumer side data set data transfer object. */
export interface ConsumerSourceDataSet extends ProxyDto {
  readonly properties?: ConsumerSourceDataSetProperties;
}

/** List of consumer source data sets. */
export interface ConsumerSourceDataSetList {
  readonly value: readonly ConsumerSourceDataSet[];
  readonly nextLink?: string;
}

/** A trigger data transfer object. */
export interface Trigger extends ProxyDto {
  readonly kind: string;
}

/** List response for triggers. */
export interface TriggerList {
  readonly value: readonly Trigger[];
  readonly nextLink?: string;
}

/** A synchronization setting data transfer object. */
export interface SynchronizationSetting extends ProxyDto {
  readonly kind: string;
}

/** List response for synchronization settings. */
export interface SynchronizationSettingList {
  readonly value: readonly SynchronizationSetting[];
  readonly nextLink?: string;
}

/** A view of a synchronization setting added by the provider. */
export interface SourceShareSynchronizationSetting {
  readonly kind: string;
}

/** List response for source share synchronization settings. */
export interface SourceShareSynchronizationSettingList {
  readonly value: readonly SourceShareSynchronizationSetting[];
  readonly nextLink?: string;
}

/** Provider share subscription properties. */
export interface ProviderShareSubscriptionProperties {
  readonly consumerEmail?: string;
  readonly consumerName?: string;
  readonly consumerTenantName?: string;
  readonly createdAt?: string;
  readonly providerEmail?: string;
  readonly providerName?: string;
  readonly shareSubscriptionObjectId?: string;
  readonly shareSubscriptionStatus?: ShareSubscriptionStatus;
  readonly sharedAt?: string;
}

/** A provider side share subscription data transfer object. */
export interface ProviderShareSubscription extends ProxyDto {
  readonly properties?: ProviderShareSubscriptionProperties;
}

/** List response for provider share subscriptions. */
export interface ProviderShareSubscriptionList {
  readonly value: readonly ProviderShareSubscription[];
  readonly nextLink?: string;
}

/** Response for a long running operation. */
export interface OperationResponse {
  readonly endTime?: string;
  readonly error?: DataShareErrorInfo;
  readonly startTime?: string;
  readonly status: OperationStatus;
}

/** Display metadata of one DataShare operation. */
export interface OperationModelProperties {
  readonly description?: string;
  readonly operation?: string;
  readonly provider?: string;
  readonly resource?: string;
}

/** The response model for get operations. */
export interface OperationModel {
  readonly name?: string;
  readonly origin?: string;
  readonly display?: OperationModelProperties;
}

/** List response for operations. */
export interface OperationList {
  readonly value: readonly OperationModel[];
  readonly nextLink?: string;
}

/** A share subscription synchronization data transfer object. */
export interface ShareSubscriptionSynchronization {
  readonly durationMs?: number;
  readonly endTime?: string;
  readonly message?: string;
  readonly startTime?: string;
  readonly status?: string;
  readonly synchronizationId: string;
  readonly synchronizationMode?: SynchronizationMode;
}

/** List of share subscription synchronizations. */
export interface ShareSubscriptionSynchronizationList {
  readonly value: readonly ShareSubscriptionSynchronization[];
  readonly nextLink?: string;
}

/** Payload for synchronizing data. */
export interface Synchronize {
  readonly synchronizationMode?: SynchronizationMode;
}

/** A share synchronization data transfer object. */
export interface ShareSynchronization {
  readonly consumerEmail?: string;
  readonly consumerName?: string;
  readonly consumerTenantName?: string;
  readonly durationMs?: number;
  readonly endTime?: string;
  readonly message?: string;
  readonly startTime?: string;
  readonly status?: string;
  readonly synchronizationId?: string;
  readonly synchronizationMode?: SynchronizationMode;
}

/** List response for share synchronizations. */
export interface ShareSynchronizationList {
  readonly value: readonly ShareSynchronization[];
  readonly nextLink?: string;
}

/** Synchronization details at data set level. */
export interface SynchronizationDetails {
  readonly dataSetId?: string;
  readonly dataSetType?: DataSetKind;
  readonly durationMs?: number;
  readonly endTime?: string;
  readonly filesRead?: number;
  readonly filesWritten?: number;
  readonly message?: string;
  readonly name?: string;
  readonly rowsCopied?: number;
  readonly rowsRead?: number;
  readonly sizeRead?: number;
  readonly sizeWritten?: number;
  readonly startTime?: string;
  readonly status?: string;
  readonly vCore?: number;
}

/** Details of a synchronization. */
export interface SynchronizationDetailsList {
  readonly value: readonly SynchronizationDetails[];
  readonly nextLink?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Default `api-version` query parameter (defaults to the spec version). */
  apiVersion?: string;
  /** Bearer token sent as an `Authorization` header. */
  accessToken?: string;
  /** Async bearer token source; concurrent refreshes collapse into one call. */
  accessTokenProvider?: () => Promise<string>;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 15000). */
  timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  baseDelayMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
}
