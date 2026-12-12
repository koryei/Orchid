/**
 * Typed operation surface of {@link OrchidClient}: one method per OpenAPI
 * operation. The declarations are erased at compile time and the
 * implementations are generated from the route table at runtime.
 */
import type {
  Account,
  AccountList,
  AccountScope,
  AccountUpdateParameters,
  ConsumerInvitation,
  ConsumerInvitationList,
  ConsumerSourceDataSetList,
  DataSet,
  DataSetList,
  DataSetMapping,
  DataSetMappingList,
  Invitation,
  InvitationList,
  OperationList,
  OperationResponse,
  Opt,
  Pager,
  ProviderShareSubscription,
  ProviderShareSubscriptionList,
  RequestOptions,
  Share,
  ShareList,
  ShareScope,
  ShareSubscription,
  ShareSubscriptionList,
  ShareSubscriptionScope,
  ShareSubscriptionSynchronization,
  ShareSubscriptionSynchronizationList,
  ShareSynchronization,
  ShareSynchronizationList,
  SourceShareSynchronizationSettingList,
  SynchronizationDetailsList,
  SynchronizationSetting,
  SynchronizationSettingList,
  Synchronize,
  Trigger,
  TriggerList,
} from "./models";

/** Shared path parameters of the invitation-scoped consumer operations. */
export interface ConsumerInvitationParams {
  location: string;
  apiVersion?: string;
}

/** The 50 operations of the DataShare OpenAPI document. */
export interface Operations {
  listConsumerInvitations(p?: Pager, o?: RequestOptions): Promise<ConsumerInvitationList>;
  rejectConsumerInvitation(
    p: ConsumerInvitationParams & { body: ConsumerInvitation },
    o?: RequestOptions
  ): Promise<ConsumerInvitation>;
  getConsumerInvitation(
    p: ConsumerInvitationParams & { invitationId: string },
    o?: RequestOptions
  ): Promise<ConsumerInvitation>;
  operationsList(p?: Opt, o?: RequestOptions): Promise<OperationList>;
  accountsListBySubscription(p: { subscriptionId: string } & Pager, o?: RequestOptions): Promise<AccountList>;
  accountsListByResourceGroup(
    p: { subscriptionId: string; resourceGroupName: string } & Pager,
    o?: RequestOptions
  ): Promise<AccountList>;
  accountsDelete(p: AccountScope, o?: RequestOptions): Promise<OperationResponse | undefined>;
  accountsGet(p: AccountScope, o?: RequestOptions): Promise<Account>;
  accountsUpdate(p: AccountScope & { body: AccountUpdateParameters }, o?: RequestOptions): Promise<Account>;
  accountsCreate(p: AccountScope & { body: Account }, o?: RequestOptions): Promise<Account>;
  shareSubscriptionsListByAccount(
    p: AccountScope & Pager,
    o?: RequestOptions
  ): Promise<ShareSubscriptionList>;
  shareSubscriptionsDelete(
    p: ShareSubscriptionScope,
    o?: RequestOptions
  ): Promise<OperationResponse | undefined>;
  shareSubscriptionsGet(p: ShareSubscriptionScope, o?: RequestOptions): Promise<ShareSubscription>;
  shareSubscriptionsCreate(
    p: ShareSubscriptionScope & { body: ShareSubscription },
    o?: RequestOptions
  ): Promise<ShareSubscription>;
  consumerSourceDataSetsList(
    p: ShareSubscriptionScope & Pager,
    o?: RequestOptions
  ): Promise<ConsumerSourceDataSetList>;
  shareSubscriptionsSynchronize(
    p: ShareSubscriptionScope & { body: Synchronize },
    o?: RequestOptions
  ): Promise<ShareSubscriptionSynchronization>;
  shareSubscriptionsCancelSynchronization(
    p: ShareSubscriptionScope & { body: ShareSubscriptionSynchronization },
    o?: RequestOptions
  ): Promise<ShareSubscriptionSynchronization>;
  shareSubscriptionsListSourceShareSynchronizationSettings(
    p: ShareSubscriptionScope & Pager,
    o?: RequestOptions
  ): Promise<SourceShareSynchronizationSettingList>;
  shareSubscriptionsListSynchronizationDetails(
    p: ShareSubscriptionScope & Pager & { body?: ShareSubscriptionSynchronization },
    o?: RequestOptions
  ): Promise<SynchronizationDetailsList>;
  shareSubscriptionsListSynchronizations(
    p: ShareSubscriptionScope & Pager,
    o?: RequestOptions
  ): Promise<ShareSubscriptionSynchronizationList>;
  dataSetMappingsList(p: ShareSubscriptionScope & Pager, o?: RequestOptions): Promise<DataSetMappingList>;
  dataSetMappingsDelete(
    p: ShareSubscriptionScope & { dataSetMappingName: string },
    o?: RequestOptions
  ): Promise<void>;
  dataSetMappingsGet(
    p: ShareSubscriptionScope & { dataSetMappingName: string },
    o?: RequestOptions
  ): Promise<DataSetMapping>;
  dataSetMappingsCreate(
    p: ShareSubscriptionScope & { dataSetMappingName: string; body: DataSetMapping },
    o?: RequestOptions
  ): Promise<DataSetMapping>;
  triggersList(p: ShareSubscriptionScope & Pager, o?: RequestOptions): Promise<TriggerList>;
  triggersDelete(
    p: ShareSubscriptionScope & { triggerName: string },
    o?: RequestOptions
  ): Promise<OperationResponse | undefined>;
  triggersGet(p: ShareSubscriptionScope & { triggerName: string }, o?: RequestOptions): Promise<Trigger>;
  triggersCreate(
    p: ShareSubscriptionScope & { triggerName: string; body: Trigger },
    o?: RequestOptions
  ): Promise<Trigger>;
  sharesListByAccount(p: AccountScope & Pager, o?: RequestOptions): Promise<ShareList>;
  sharesDelete(p: ShareScope, o?: RequestOptions): Promise<OperationResponse | undefined>;
  sharesGet(p: ShareScope, o?: RequestOptions): Promise<Share>;
  sharesCreate(p: ShareScope & { body: Share }, o?: RequestOptions): Promise<Share>;
  sharesListSynchronizationDetails(
    p: ShareScope & Pager & { body: ShareSynchronization },
    o?: RequestOptions
  ): Promise<SynchronizationDetailsList>;
  sharesListSynchronizations(p: ShareScope & Pager, o?: RequestOptions): Promise<ShareSynchronizationList>;
  providerShareSubscriptionsList(
    p: ShareScope & Pager,
    o?: RequestOptions
  ): Promise<ProviderShareSubscriptionList>;
  providerShareSubscriptionsGet(
    p: ShareScope & { providerShareSubscriptionId: string },
    o?: RequestOptions
  ): Promise<ProviderShareSubscription>;
  providerShareSubscriptionsReinstate(
    p: ShareScope & { providerShareSubscriptionId: string },
    o?: RequestOptions
  ): Promise<ProviderShareSubscription>;
  providerShareSubscriptionsRevoke(
    p: ShareScope & { providerShareSubscriptionId: string },
    o?: RequestOptions
  ): Promise<ProviderShareSubscription>;
  synchronizationSettingsList(p: ShareScope & Pager, o?: RequestOptions): Promise<SynchronizationSettingList>;
  synchronizationSettingsDelete(
    p: ShareScope & { synchronizationSettingName: string },
    o?: RequestOptions
  ): Promise<OperationResponse | undefined>;
  synchronizationSettingsGet(
    p: ShareScope & { synchronizationSettingName: string },
    o?: RequestOptions
  ): Promise<SynchronizationSetting>;
  synchronizationSettingsCreate(
    p: ShareScope & { synchronizationSettingName: string; body: SynchronizationSetting },
    o?: RequestOptions
  ): Promise<SynchronizationSetting>;
  dataSetsList(p: ShareScope & Pager, o?: RequestOptions): Promise<DataSetList>;
  dataSetsDelete(p: ShareScope & { dataSetName: string }, o?: RequestOptions): Promise<void>;
  dataSetsGet(p: ShareScope & { dataSetName: string }, o?: RequestOptions): Promise<DataSet>;
  dataSetsCreate(p: ShareScope & { dataSetName: string; body: DataSet }, o?: RequestOptions): Promise<DataSet>;
  invitationsList(p: ShareScope & Pager, o?: RequestOptions): Promise<InvitationList>;
  invitationsDelete(p: ShareScope & { invitationName: string }, o?: RequestOptions): Promise<void>;
  invitationsGet(p: ShareScope & { invitationName: string }, o?: RequestOptions): Promise<Invitation>;
  invitationsCreate(
    p: ShareScope & { invitationName: string; body: Invitation },
    o?: RequestOptions
  ): Promise<Invitation>;
}
