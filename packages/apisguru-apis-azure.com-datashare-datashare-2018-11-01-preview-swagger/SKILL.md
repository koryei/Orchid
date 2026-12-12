---
name: apisguru-apis-azure-com-datashare-datashare-2018-11-01-pre-b4e4c
description: Call the DataShareManagementClient API (version 2018-11-01-preview, 50 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-datashare-datashare-2018-11-01-preview-swagger. Use when a task mentions DataShareManagementClient or operations such as ConsumerInvitationsListInvitations, ConsumerInvitationsRejectInvitation, ConsumerInvitationsGet.
---

# DataShareManagementClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the DataShareManagementClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-datashare-datashare-2018-11-01-preview-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-datashare-datashare-2018-11-01-preview-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (25 of 50 shown)

- `ConsumerInvitationsListInvitations` — `GET /providers/Microsoft.DataShare/ListInvitations`: List the invitations
- `ConsumerInvitationsRejectInvitation` — `POST /providers/Microsoft.DataShare/locations/{location}/RejectInvitation`: Rejects the invitation identified by invitationId
- `ConsumerInvitationsGet` — `GET /providers/Microsoft.DataShare/locations/{location}/consumerInvitations/{invitationId}`: Gets the invitation identified by invitationId
- `OperationsList` — `GET /providers/Microsoft.DataShare/operations`: Lists the available operations
- `AccountsListBySubscription` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.DataShare/accounts`: List Accounts in a subscription
- `AccountsListByResourceGroup` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataShare/accounts`: List Accounts in a resource group
- `AccountsGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataShare/accounts/{accountName}`: Get an account under a resource group
- `AccountsCreate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataShare/accounts/{accountName}`: Create an account in the given resource group
- `AccountsDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataShare/accounts/{accountName}`: Delete an account
- `AccountsUpdate` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataShare/accounts/{accountName}`: Patch a given account
- `ShareSubscriptionsListByAccount` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataShare/accounts/{accountName}/shareSubscriptions`: List of available share subscriptions under an account.
- `ShareSubscriptionsGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataShare/accounts/{accountName}/shareSubscriptions/{shareSubscriptionName}`: Get shareSubscription in an account.
- `ShareSubscriptionsCreate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataShare/accounts/{accountName}/shareSubscriptions/{shareSubscriptionName}`: Create shareSubscription in an account.
- `ShareSubscriptionsDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataShare/accounts/{accountName}/shareSubscriptions/{shareSubscriptionName}`: Delete shareSubscription in an account.
- `ConsumerSourceDataSetsListByShareSubscription` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataShare/accounts/{accountName}/shareSubscriptions/{shareSubscriptionName}/ConsumerSourceDataSets`: Get source dataSets of a shareSubscription.
- `ShareSubscriptionsSynchronize` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataShare/accounts/{accountName}/shareSubscriptions/{shareSubscriptionName}/Synchronize`: Initiate an asynchronous data share job
- `ShareSubscriptionsCancelSynchronization` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataShare/accounts/{accountName}/shareSubscriptions/{shareSubscriptionName}/cancelSynchronization`: Request cancellation of a data share snapshot
- `DataSetMappingsListByShareSubscription` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataShare/accounts/{accountName}/shareSubscriptions/{shareSubscriptionName}/dataSetMappings`: List DataSetMappings in a share subscription.
- `DataSetMappingsGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataShare/accounts/{accountName}/shareSubscriptions/{shareSubscriptionName}/dataSetMappings/{dataSetMappingName}`: Get DataSetMapping in a shareSubscription.
- `DataSetMappingsCreate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataShare/accounts/{accountName}/shareSubscriptions/{shareSubscriptionName}/dataSetMappings/{dataSetMappingName}`: Maps a source data set in the source share to a sink data set in the share subscription. Enables…
- `DataSetMappingsDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataShare/accounts/{accountName}/shareSubscriptions/{shareSubscriptionName}/dataSetMappings/{dataSetMappingName}`: Delete DataSetMapping in a shareSubscription.
- `ShareSubscriptionsListSourceShareSynchronizationSettings` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataShare/accounts/{accountName}/shareSubscriptions/{shareSubscriptionName}/listSourceShareSynchronizationSettings`: Get source share synchronization settings for a shareSubscription.
- `ShareSubscriptionsListSynchronizationDetails` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataShare/accounts/{accountName}/shareSubscriptions/{shareSubscriptionName}/listSynchronizationDetails`: List data set level details for a share subscription synchronization
- `ShareSubscriptionsListSynchronizations` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataShare/accounts/{accountName}/shareSubscriptions/{shareSubscriptionName}/listSynchronizations`: List Synchronizations in a share subscription.
- `TriggersListByShareSubscription` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DataShare/accounts/{accountName}/shareSubscriptions/{shareSubscriptionName}/triggers`: List Triggers in a share subscription.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-datashare-datashare-2018-11-01-preview-swagger/`.
