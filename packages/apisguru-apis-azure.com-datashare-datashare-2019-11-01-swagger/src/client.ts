/**
 * Zero-dependency TypeScript SDK for the Azure Data Share Resource Provider
 * (`apisguru-apis-azure.com-datashare-datashare-2019-11-01-swagger`).
 *
 * The transport, retry loop, auth, SSRF/traversal guards and payload bounds are
 * the shared Azure resource-provider implementation in `@factory/core`; this
 * file only declares the operation table of the Data Share RP and the typed
 * parameter shapes of its 50 operations.
 */
import {
  RpApiError,
  RpClient,
  rpMethodName,
  rpRoleOf,
  type RpClientOptions,
  type RpDispatch,
  type RpEndpoint,
  type RpOperationInput,
  type RpQueryValue,
  type RpRequestOptions,
} from "@factory/core";

export {
  assertCleanHeaderValue as sanitizeHeaderValue,
  assertRequestHeaderName as assertHeaderName,
  assertSafeApiBaseUrl as assertSafeBaseUrl,
  assertSafeJsonPayload as assertSafeJson,
  assertSafePathSegment as assertSafePathValue,
  redactWithSecrets as redact,
  type RpQueryValue as QueryValue,
} from "@factory/core";

/** One OpenAPI operation exposed by this SDK. */
export type EndpointSpec = RpEndpoint;

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** JSON object payload accepted by create/update operations. */
export type JsonBody = Readonly<Record<string, unknown>>;

/** Per-call options. */
export type RequestOptions = RpRequestOptions;

/** Query/body bag accepted by the generic operation runner. */
export type OperationInput = RpOperationInput;

/** Error thrown for non-2xx responses or malformed payloads. */
export { RpApiError as ApiError };

const ACCOUNTS =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataShare/accounts";
const ACCT = `${ACCOUNTS}/{accountName}`;
const SS = `${ACCT}/shareSubscriptions/{shareSubscriptionName}`;
const SHARE = `${ACCT}/shares/{shareName}`;

/** One table row: `[method, path, operationId]` for an OpenAPI operation. */
type EndpointRow = readonly [method: string, path: string, operationId: string];

const ENDPOINT_ROWS: readonly EndpointRow[] = [
  ["GET", "/providers/Microsoft.DataShare/ListInvitations", "ConsumerInvitations_ListInvitations"],
  ["POST", "/providers/Microsoft.DataShare/locations/{location}/RejectInvitation", "ConsumerInvitations_RejectInvitation"],
  ["GET", "/providers/Microsoft.DataShare/locations/{location}/consumerInvitations/{invitationId}", "ConsumerInvitations_Get"],
  ["GET", "/providers/Microsoft.DataShare/operations", "Operations_List"],
  ["GET", "/subscriptions/{subscriptionId}/providers/Microsoft.DataShare/accounts", "Accounts_ListBySubscription"],
  ["GET", ACCOUNTS, "Accounts_ListByResourceGroup"],
  ["DELETE", ACCT, "Accounts_Delete"],
  ["GET", ACCT, "Accounts_Get"],
  ["PATCH", ACCT, "Accounts_Update"],
  ["PUT", ACCT, "Accounts_Create"],
  ["GET", `${ACCT}/shareSubscriptions`, "ShareSubscriptions_ListByAccount"],
  ["DELETE", SS, "ShareSubscriptions_Delete"],
  ["GET", SS, "ShareSubscriptions_Get"],
  ["PUT", SS, "ShareSubscriptions_Create"],
  ["GET", `${SS}/ConsumerSourceDataSets`, "ConsumerSourceDataSets_ListByShareSubscription"],
  ["POST", `${SS}/Synchronize`, "ShareSubscriptions_Synchronize"],
  ["POST", `${SS}/cancelSynchronization`, "ShareSubscriptions_CancelSynchronization"],
  ["GET", `${SS}/dataSetMappings`, "DataSetMappings_ListByShareSubscription"],
  ["DELETE", `${SS}/dataSetMappings/{dataSetMappingName}`, "DataSetMappings_Delete"],
  ["GET", `${SS}/dataSetMappings/{dataSetMappingName}`, "DataSetMappings_Get"],
  ["PUT", `${SS}/dataSetMappings/{dataSetMappingName}`, "DataSetMappings_Create"],
  ["POST", `${SS}/listSourceShareSynchronizationSettings`, "ShareSubscriptions_ListSourceShareSynchronizationSettings"],
  ["POST", `${SS}/listSynchronizationDetails`, "ShareSubscriptions_ListSynchronizationDetails"],
  ["POST", `${SS}/listSynchronizations`, "ShareSubscriptions_ListSynchronizations"],
  ["GET", `${SS}/triggers`, "Triggers_ListByShareSubscription"],
  ["DELETE", `${SS}/triggers/{triggerName}`, "Triggers_Delete"],
  ["GET", `${SS}/triggers/{triggerName}`, "Triggers_Get"],
  ["PUT", `${SS}/triggers/{triggerName}`, "Triggers_Create"],
  ["GET", `${ACCT}/shares`, "Shares_ListByAccount"],
  ["DELETE", SHARE, "Shares_Delete"],
  ["GET", SHARE, "Shares_Get"],
  ["PUT", SHARE, "Shares_Create"],
  ["GET", `${SHARE}/dataSets`, "DataSets_ListByShare"],
  ["DELETE", `${SHARE}/dataSets/{dataSetName}`, "DataSets_Delete"],
  ["GET", `${SHARE}/dataSets/{dataSetName}`, "DataSets_Get"],
  ["PUT", `${SHARE}/dataSets/{dataSetName}`, "DataSets_Create"],
  ["GET", `${SHARE}/invitations`, "Invitations_ListByShare"],
  ["DELETE", `${SHARE}/invitations/{invitationName}`, "Invitations_Delete"],
  ["GET", `${SHARE}/invitations/{invitationName}`, "Invitations_Get"],
  ["PUT", `${SHARE}/invitations/{invitationName}`, "Invitations_Create"],
  ["POST", `${SHARE}/listSynchronizationDetails`, "Shares_ListSynchronizationDetails"],
  ["POST", `${SHARE}/listSynchronizations`, "Shares_ListSynchronizations"],
  ["GET", `${SHARE}/providerShareSubscriptions`, "ProviderShareSubscriptions_ListByShare"],
  ["GET", `${SHARE}/providerShareSubscriptions/{providerShareSubscriptionId}`, "ProviderShareSubscriptions_GetByShare"],
  ["POST", `${SHARE}/providerShareSubscriptions/{providerShareSubscriptionId}/reinstate`, "ProviderShareSubscriptions_Reinstate"],
  ["POST", `${SHARE}/providerShareSubscriptions/{providerShareSubscriptionId}/revoke`, "ProviderShareSubscriptions_Revoke"],
  ["GET", `${SHARE}/synchronizationSettings`, "SynchronizationSettings_ListByShare"],
  ["DELETE", `${SHARE}/synchronizationSettings/{synchronizationSettingName}`, "SynchronizationSettings_Delete"],
  ["GET", `${SHARE}/synchronizationSettings/{synchronizationSettingName}`, "SynchronizationSettings_Get"],
  ["PUT", `${SHARE}/synchronizationSettings/{synchronizationSettingName}`, "SynchronizationSettings_Create"],
];

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ENDPOINT_ROWS.map(([method, path, operationId]) => ({
  method,
  path,
  operationId,
}));

/** Operation table: one row per OpenAPI operation, in document order. */
export const ENDPOINTS: readonly EndpointSpec[] = SDK_ENDPOINTS;

/** Semantic role of an operation, for example `accounts.get`. */
export const roleOf = rpRoleOf;

/** Constructor options for {@link OrchidClient}. */
export type ClientOptions = RpClientOptions;

/** One pageable result collection returned by the Data Share RP. */
export interface ListResult<T> {
  readonly value: readonly T[];
  readonly nextLink?: string;
}

/** Display metadata of one Data Share RP operation. */
export interface OperationDisplay {
  readonly description?: string;
  readonly operation?: string;
  readonly provider?: string;
  readonly resource?: string;
}

/** One entry of the operations catalogue. */
export interface OperationModel {
  readonly name?: string;
  readonly origin?: string;
  readonly display?: OperationDisplay;
  readonly properties?: Readonly<Record<string, unknown>>;
}

/** Long-running operation envelope. */
export interface OperationResponse {
  readonly status: "Accepted" | "InProgress" | "TransientFailure" | "Succeeded" | "Failed" | "Canceled";
  readonly startTime?: string;
  readonly endTime?: string;
  readonly error?: DataShareErrorInfo;
}

/** Error body of the Data Share RP. */
export interface DataShareErrorInfo {
  readonly code: string;
  readonly message: string;
  readonly target?: string;
  readonly details?: readonly DataShareErrorInfo[];
}

/** Envelope of an error response. */
export interface DataShareError {
  readonly error: DataShareErrorInfo;
}

/** Identity attached to a Data Share account. */
export interface Identity {
  readonly type?: "SystemAssigned";
  readonly principalId?: string;
  readonly tenantId?: string;
}

/** Account property bag. */
export interface AccountProperties {
  readonly createdAt?: string;
  readonly provisioningState?: string;
  readonly userEmail?: string;
  readonly userName?: string;
}

/** A Data Share account. */
export interface Account {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly location?: string;
  readonly tags?: Readonly<Record<string, string>>;
  readonly identity: Identity;
  readonly properties?: AccountProperties;
}

/** Update parameters for an account. */
export interface AccountUpdateParameters {
  readonly tags?: Readonly<Record<string, string>>;
}

/** Share subscription properties. */
export interface ShareSubscriptionProperties {
  readonly invitationId: string;
  readonly sourceShareLocation: string;
  readonly createdAt?: string;
  readonly providerEmail?: string;
  readonly providerName?: string;
  readonly providerTenantName?: string;
  readonly provisioningState?: string;
  readonly shareDescription?: string;
  readonly shareKind?: "CopyBased" | "InPlace";
  readonly shareName?: string;
  readonly shareSubscriptionStatus?: "Active" | "Revoked" | "SourceDeleted" | "Revoking";
  readonly shareTerms?: string;
  readonly userEmail?: string;
  readonly userName?: string;
}

/** A share subscription. */
export interface ShareSubscription {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly properties: ShareSubscriptionProperties;
}

/** Synchronization payload used to start or cancel a copy job. */
export interface Synchronize {
  readonly synchronizationMode?: "Incremental" | "FullSync";
}

/** A share subscription synchronization record. */
export interface ShareSubscriptionSynchronization {
  readonly synchronizationId: string;
  readonly durationMs?: number;
  readonly endTime?: string;
  readonly message?: string;
  readonly startTime?: string;
  readonly status?: string;
  readonly synchronizationMode?: "Incremental" | "FullSync";
}

/** A share synchronization record. */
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
  readonly synchronizationMode?: "Incremental" | "FullSync";
}

/** Synchronization details at data set level. */
export interface SynchronizationDetails {
  readonly dataSetId?: string;
  readonly dataSetType?: string;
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

/** A source share synchronization setting. */
export interface SourceShareSynchronizationSetting {
  readonly kind: "ScheduleBased";
  readonly recurrenceInterval?: "Hour" | "Day";
  readonly synchronizationTime?: string;
}

/** A synchronization setting. */
export interface SynchronizationSetting {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly kind: "ScheduleBased";
  readonly properties?: Readonly<Record<string, unknown>>;
}

/** A trigger. */
export interface Trigger {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly kind: "ScheduleBased";
  readonly properties?: Readonly<Record<string, unknown>>;
}

/** A share. */
export interface Share {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly properties?: Readonly<Record<string, unknown>>;
}

/** A data set. */
export interface DataSet {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly kind: string;
  readonly properties?: Readonly<Record<string, unknown>>;
}

/** A data set mapping. */
export interface DataSetMapping {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly kind: string;
  readonly properties?: Readonly<Record<string, unknown>>;
}

/** An invitation to a share. */
export interface Invitation {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly properties?: Readonly<Record<string, unknown>>;
}

/** A consumer-side invitation. */
export interface ConsumerInvitation {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly properties: Readonly<Record<string, unknown>>;
}

/** A consumer-side source data set. */
export interface ConsumerSourceDataSet {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly properties?: Readonly<Record<string, unknown>>;
}

/** A provider-side share subscription. */
export interface ProviderShareSubscription {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly properties?: Readonly<Record<string, unknown>>;
}

/** Options accepted by operations that only take `api-version`. */
export interface ApiVersionParams {
  apiVersion?: string;
}

/** Options accepted by operations scoped to a subscription. */
export interface SubscriptionParams {
  subscriptionId: string;
  apiVersion?: string;
}

/** Options accepted by operations scoped to a subscription and resource group. */
export interface ResourceGroupParams {
  subscriptionId: string;
  resourceGroupName: string;
  apiVersion?: string;
}

/** Options accepted by operations scoped to an account. */
export interface AccountParams extends ResourceGroupParams {
  accountName: string;
}

/** Options accepted by operations scoped to a share subscription. */
export interface ShareSubscriptionParams extends AccountParams {
  shareSubscriptionName: string;
}

/** Options accepted by operations scoped to a data set mapping. */
export interface DataSetMappingParams extends ShareSubscriptionParams {
  dataSetMappingName: string;
}

/** Options accepted by operations scoped to a trigger. */
export interface TriggerParams extends ShareSubscriptionParams {
  triggerName: string;
}

/** Options accepted by operations scoped to a share. */
export interface ShareParams extends AccountParams {
  shareName: string;
}

/** Options accepted by operations scoped to a data set. */
export interface DataSetParams extends ShareParams {
  dataSetName: string;
}

/** Options accepted by operations scoped to an invitation. */
export interface InvitationParams extends ShareParams {
  invitationName: string;
}

/** Options accepted by operations scoped to a synchronization setting. */
export interface SynchronizationSettingParams extends ShareParams {
  synchronizationSettingName: string;
}

/** Options accepted by operations scoped to a provider share subscription. */
export interface ProviderShareSubscriptionParams extends ShareParams {
  providerShareSubscriptionId: string;
}

/** Options accepted by the consumer invitation operations. */
export interface ConsumerInvitationParams {
  location: string;
  invitationId: string;
  apiVersion?: string;
}

/** Options accepted by `ConsumerInvitations_RejectInvitation`. */
export interface RejectInvitationParams {
  location: string;
  body: JsonBody;
  apiVersion?: string;
}

/** Options accepted by the paged list operations. */
export interface PagedParams {
  skipToken?: string;
}

/** Typed convenience methods, one per OpenAPI operation, backed by `invoke`. */
export interface OrchidClient {
  operationsList(params?: ApiVersionParams & PagedParams): Promise<ListResult<OperationModel>>;
  consumerInvitationsListInvitations(params?: ApiVersionParams & PagedParams): Promise<ListResult<ConsumerInvitation>>;
  consumerInvitationsGet(params: ConsumerInvitationParams): Promise<ConsumerInvitation>;
  consumerInvitationsRejectInvitation(params: RejectInvitationParams): Promise<ConsumerInvitation>;
  accountsListBySubscription(params: SubscriptionParams & PagedParams): Promise<ListResult<Account>>;
  accountsListByResourceGroup(params: ResourceGroupParams & PagedParams): Promise<ListResult<Account>>;
  accountsGet(params: AccountParams): Promise<Account>;
  accountsCreate(params: AccountParams & { body: JsonBody }): Promise<Account>;
  accountsUpdate(params: AccountParams & { body: AccountUpdateParameters }): Promise<Account>;
  accountsDelete(params: AccountParams): Promise<OperationResponse | undefined>;
  shareSubscriptionsListByAccount(params: AccountParams & PagedParams): Promise<ListResult<ShareSubscription>>;
  shareSubscriptionsGet(params: ShareSubscriptionParams): Promise<ShareSubscription>;
  shareSubscriptionsCreate(params: ShareSubscriptionParams & { body: JsonBody }): Promise<ShareSubscription>;
  shareSubscriptionsDelete(params: ShareSubscriptionParams): Promise<OperationResponse | undefined>;
  consumerSourceDataSetsListByShareSubscription(
    params: ShareSubscriptionParams & PagedParams
  ): Promise<ListResult<ConsumerSourceDataSet>>;
  shareSubscriptionsSynchronize(
    params: ShareSubscriptionParams & { body: Synchronize }
  ): Promise<ShareSubscriptionSynchronization>;
  shareSubscriptionsCancelSynchronization(
    params: ShareSubscriptionParams & { body: JsonBody }
  ): Promise<ShareSubscriptionSynchronization>;
  shareSubscriptionsListSourceShareSynchronizationSettings(
    params: ShareSubscriptionParams & PagedParams
  ): Promise<ListResult<SourceShareSynchronizationSetting>>;
  shareSubscriptionsListSynchronizationDetails(
    params: ShareSubscriptionParams & PagedParams & { body: JsonBody }
  ): Promise<ListResult<SynchronizationDetails>>;
  shareSubscriptionsListSynchronizations(
    params: ShareSubscriptionParams & PagedParams
  ): Promise<ListResult<ShareSubscriptionSynchronization>>;
  dataSetMappingsListByShareSubscription(
    params: ShareSubscriptionParams & PagedParams
  ): Promise<ListResult<DataSetMapping>>;
  dataSetMappingsGet(params: DataSetMappingParams): Promise<DataSetMapping>;
  dataSetMappingsCreate(params: DataSetMappingParams & { body: JsonBody }): Promise<DataSetMapping>;
  dataSetMappingsDelete(params: DataSetMappingParams): Promise<undefined>;
  triggersListByShareSubscription(params: ShareSubscriptionParams & PagedParams): Promise<ListResult<Trigger>>;
  triggersGet(params: TriggerParams): Promise<Trigger>;
  triggersCreate(params: TriggerParams & { body: JsonBody }): Promise<Trigger>;
  triggersDelete(params: TriggerParams): Promise<OperationResponse | undefined>;
  sharesListByAccount(params: AccountParams & PagedParams): Promise<ListResult<Share>>;
  sharesGet(params: ShareParams): Promise<Share>;
  sharesCreate(params: ShareParams & { body: JsonBody }): Promise<Share>;
  sharesDelete(params: ShareParams): Promise<OperationResponse | undefined>;
  dataSetsListByShare(params: ShareParams & PagedParams): Promise<ListResult<DataSet>>;
  dataSetsGet(params: DataSetParams): Promise<DataSet>;
  dataSetsCreate(params: DataSetParams & { body: JsonBody }): Promise<DataSet>;
  dataSetsDelete(params: DataSetParams): Promise<undefined>;
  invitationsListByShare(params: ShareParams & PagedParams): Promise<ListResult<Invitation>>;
  invitationsGet(params: InvitationParams): Promise<Invitation>;
  invitationsCreate(params: InvitationParams & { body: JsonBody }): Promise<Invitation>;
  invitationsDelete(params: InvitationParams): Promise<undefined>;
  sharesListSynchronizationDetails(
    params: ShareParams & PagedParams & { body: JsonBody }
  ): Promise<ListResult<SynchronizationDetails>>;
  sharesListSynchronizations(params: ShareParams & PagedParams): Promise<ListResult<ShareSynchronization>>;
  providerShareSubscriptionsListByShare(
    params: ShareParams & PagedParams
  ): Promise<ListResult<ProviderShareSubscription>>;
  providerShareSubscriptionsGetByShare(params: ProviderShareSubscriptionParams): Promise<ProviderShareSubscription>;
  providerShareSubscriptionsReinstate(params: ProviderShareSubscriptionParams): Promise<ProviderShareSubscription>;
  providerShareSubscriptionsRevoke(params: ProviderShareSubscriptionParams): Promise<ProviderShareSubscription>;
  synchronizationSettingsListByShare(params: ShareParams & PagedParams): Promise<ListResult<SynchronizationSetting>>;
  synchronizationSettingsGet(params: SynchronizationSettingParams): Promise<SynchronizationSetting>;
  synchronizationSettingsCreate(
    params: SynchronizationSettingParams & { body: JsonBody }
  ): Promise<SynchronizationSetting>;
  synchronizationSettingsDelete(params: SynchronizationSettingParams): Promise<OperationResponse | undefined>;
}

/** Typed client for the Azure Data Share Resource Provider. */
export class OrchidClient extends RpClient {
  constructor(options: ClientOptions = {}) {
    super(options, SDK_ENDPOINTS);
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}

/** camelCase method name installed for an operation id. */
export const methodName = rpMethodName;

/** Runtime shape of one table-driven method. */
export type Dispatch = RpDispatch;
