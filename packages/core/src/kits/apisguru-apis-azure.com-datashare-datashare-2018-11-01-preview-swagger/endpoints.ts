/**
 * Endpoint table of the DataShare SDK.
 *
 * Every path template lives once in {@link API_PATHS}; the 50 operations are
 * one compact row each in {@link MANIFEST}, so `SDK_ENDPOINTS` and the MCP tool
 * catalogue are both generated from the same table instead of being typed out.
 */
import type { EndpointSpec } from "./models";

const ACCOUNT =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataShare/accounts/{accountName}";
const SHARE_SUB = `${ACCOUNT}/shareSubscriptions/{shareSubscriptionName}`;
const SHARE = `${ACCOUNT}/shares/{shareName}`;
const PROVIDER_SUB = `${SHARE}/providerShareSubscriptions/{providerShareSubscriptionId}`;

/** Every path template of the OpenAPI document (shared with the MCP server). */
export const API_PATHS = {
  listInvitations: "/providers/Microsoft.DataShare/ListInvitations",
  rejectInvitation: "/providers/Microsoft.DataShare/locations/{location}/RejectInvitation",
  getInvitation: "/providers/Microsoft.DataShare/locations/{location}/consumerInvitations/{invitationId}",
  operations: "/providers/Microsoft.DataShare/operations",
  accountsBySubscription: "/subscriptions/{subscriptionId}/providers/Microsoft.DataShare/accounts",
  accountsByResourceGroup:
    "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataShare/accounts",
  account: ACCOUNT,
  shareSubscriptions: `${ACCOUNT}/shareSubscriptions`,
  shareSubscription: SHARE_SUB,
  consumerSourceDataSets: `${SHARE_SUB}/ConsumerSourceDataSets`,
  synchronize: `${SHARE_SUB}/Synchronize`,
  cancelSynchronization: `${SHARE_SUB}/cancelSynchronization`,
  dataSetMappings: `${SHARE_SUB}/dataSetMappings`,
  dataSetMapping: `${SHARE_SUB}/dataSetMappings/{dataSetMappingName}`,
  sourceShareSynchronizationSettings: `${SHARE_SUB}/listSourceShareSynchronizationSettings`,
  shareSubscriptionSynchronizationDetails: `${SHARE_SUB}/listSynchronizationDetails`,
  shareSubscriptionSynchronizations: `${SHARE_SUB}/listSynchronizations`,
  triggers: `${SHARE_SUB}/triggers`,
  trigger: `${SHARE_SUB}/triggers/{triggerName}`,
  shares: `${ACCOUNT}/shares`,
  share: SHARE,
  dataSets: `${SHARE}/dataSets`,
  dataSet: `${SHARE}/dataSets/{dataSetName}`,
  invitations: `${SHARE}/invitations`,
  invitation: `${SHARE}/invitations/{invitationName}`,
  shareSynchronizationDetails: `${SHARE}/listSynchronizationDetails`,
  shareSynchronizations: `${SHARE}/listSynchronizations`,
  providerShareSubscriptions: `${SHARE}/providerShareSubscriptions`,
  providerShareSubscription: PROVIDER_SUB,
  reinstate: `${PROVIDER_SUB}/reinstate`,
  revoke: `${PROVIDER_SUB}/revoke`,
  synchronizationSettings: `${SHARE}/synchronizationSettings`,
  synchronizationSetting: `${SHARE}/synchronizationSettings/{synchronizationSettingName}`,
} as const;

const P = API_PATHS;

/** Key of a path template in {@link API_PATHS}. */
type PathKey = keyof typeof P;

/**
 * Compact route table of every operation: `METHOD pathKey operationId
 * methodName`, comma separated, so the 50 entries share their boilerplate.
 */
const MANIFEST =
  "GET listInvitations ConsumerInvitations_ListInvitations listConsumerInvitations," +
  "POST rejectInvitation ConsumerInvitations_RejectInvitation rejectConsumerInvitation," +
  "GET getInvitation ConsumerInvitations_Get getConsumerInvitation," +
  "GET operations Operations_List operationsList," +
  "GET accountsBySubscription Accounts_ListBySubscription accountsListBySubscription," +
  "GET accountsByResourceGroup Accounts_ListByResourceGroup accountsListByResourceGroup," +
  "DELETE account Accounts_Delete accountsDelete," +
  "GET account Accounts_Get accountsGet," +
  "PATCH account Accounts_Update accountsUpdate," +
  "PUT account Accounts_Create accountsCreate," +
  "GET shareSubscriptions ShareSubscriptions_ListByAccount shareSubscriptionsListByAccount," +
  "DELETE shareSubscription ShareSubscriptions_Delete shareSubscriptionsDelete," +
  "GET shareSubscription ShareSubscriptions_Get shareSubscriptionsGet," +
  "PUT shareSubscription ShareSubscriptions_Create shareSubscriptionsCreate," +
  "GET consumerSourceDataSets ConsumerSourceDataSets_ListByShareSubscription consumerSourceDataSetsList," +
  "POST synchronize ShareSubscriptions_Synchronize shareSubscriptionsSynchronize," +
  "POST cancelSynchronization ShareSubscriptions_CancelSynchronization shareSubscriptionsCancelSynchronization," +
  "GET dataSetMappings DataSetMappings_ListByShareSubscription dataSetMappingsList," +
  "DELETE dataSetMapping DataSetMappings_Delete dataSetMappingsDelete," +
  "GET dataSetMapping DataSetMappings_Get dataSetMappingsGet," +
  "PUT dataSetMapping DataSetMappings_Create dataSetMappingsCreate," +
  "POST sourceShareSynchronizationSettings ShareSubscriptions_ListSourceShareSynchronizationSettings shareSubscriptionsListSourceShareSynchronizationSettings," +
  "POST shareSubscriptionSynchronizationDetails ShareSubscriptions_ListSynchronizationDetails shareSubscriptionsListSynchronizationDetails," +
  "POST shareSubscriptionSynchronizations ShareSubscriptions_ListSynchronizations shareSubscriptionsListSynchronizations," +
  "GET triggers Triggers_ListByShareSubscription triggersList," +
  "DELETE trigger Triggers_Delete triggersDelete," +
  "GET trigger Triggers_Get triggersGet," +
  "PUT trigger Triggers_Create triggersCreate," +
  "GET shares Shares_ListByAccount sharesListByAccount," +
  "DELETE share Shares_Delete sharesDelete," +
  "GET share Shares_Get sharesGet," +
  "PUT share Shares_Create sharesCreate," +
  "GET dataSets DataSets_ListByShare dataSetsList," +
  "DELETE dataSet DataSets_Delete dataSetsDelete," +
  "GET dataSet DataSets_Get dataSetsGet," +
  "PUT dataSet DataSets_Create dataSetsCreate," +
  "GET invitations Invitations_ListByShare invitationsList," +
  "DELETE invitation Invitations_Delete invitationsDelete," +
  "GET invitation Invitations_Get invitationsGet," +
  "PUT invitation Invitations_Create invitationsCreate," +
  "POST shareSynchronizationDetails Shares_ListSynchronizationDetails sharesListSynchronizationDetails," +
  "POST shareSynchronizations Shares_ListSynchronizations sharesListSynchronizations," +
  "GET providerShareSubscriptions ProviderShareSubscriptions_ListByShare providerShareSubscriptionsList," +
  "GET providerShareSubscription ProviderShareSubscriptions_GetByShare providerShareSubscriptionsGet," +
  "POST reinstate ProviderShareSubscriptions_Reinstate providerShareSubscriptionsReinstate," +
  "POST revoke ProviderShareSubscriptions_Revoke providerShareSubscriptionsRevoke," +
  "GET synchronizationSettings SynchronizationSettings_ListByShare synchronizationSettingsList," +
  "DELETE synchronizationSetting SynchronizationSettings_Delete synchronizationSettingsDelete," +
  "GET synchronizationSetting SynchronizationSettings_Get synchronizationSettingsGet," +
  "PUT synchronizationSetting SynchronizationSettings_Create synchronizationSettingsCreate";

/** One decoded route table entry. */
export interface Route {
  readonly method: string;
  readonly key: PathKey;
  readonly operationId: string;
  readonly name: string;
}

/** Decoded route table, in OpenAPI declaration order. */
export const ROUTES: readonly Route[] = MANIFEST.split(",").map((entry) => {
  const [method = "", key = "", operationId = "", name = ""] = entry.split(" ");
  return { method, key: key as PathKey, operationId, name };
});

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROUTES.map((route) => ({
  method: route.method,
  path: P[route.key],
  operationId: route.operationId,
}));

/** Path template of a route. */
export function routePath(route: Route): string {
  return P[route.key];
}
