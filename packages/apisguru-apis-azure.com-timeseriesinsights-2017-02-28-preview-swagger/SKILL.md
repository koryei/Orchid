---
name: apisguru-apis-azure-com-timeseriesinsights-2017-02-28-prev-e5105
description: Call the TimeSeriesInsightsClient API (version 2017-02-28-preview, 22 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-timeseriesinsights-2017-02-28-preview-swagger. Use when a task mentions TimeSeriesInsightsClient or operations such as Operations_List, Environments_ListBySubscription, Environments_ListByResourceGroup.
---

# TimeSeriesInsightsClient

<!-- orchid-docs: baseline -->

## When to use this

Use this package when a task involves Azure Time Series Insights management resources (environments, access policies, event sources or reference data sets) and you want a typed client instead of hand-written HTTP calls.

Concrete triggers:

- "List the Time Series Insights environments in this subscription" or "in this resource group" (`listEnvironmentsBySubscription`, `listEnvironmentsByResourceGroup`).
- "Get / create / update / delete the environment named env1" (`getEnvironment`, `createOrUpdateEnvironment`, `updateEnvironment`, `deleteEnvironment`).
- "Grant a principal Reader or Contributor access to the environment", or "list, create, update or delete its access policies" (`listAccessPolicies`, `getAccessPolicy`, `createOrUpdateAccessPolicy`, `updateAccessPolicy`, `deleteAccessPolicy`).
- "Attach an Event Hub or IoT Hub event source to the environment", or "list, get, update or delete event sources" (`listEventSources`, `getEventSource`, `createOrUpdateEventSource`, `updateEventSource`, `deleteEventSource`).
- "List, create, update or delete the reference data sets of an environment" (`listReferenceDataSets`, `getReferenceDataSet`, `createOrUpdateReferenceDataSet`, `updateReferenceDataSet`, `deleteReferenceDataSet`).
- "Which operations does the Microsoft.TimeSeriesInsights provider offer?" (`listOperations`).

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-timeseriesinsights-2017-02-28-preview-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-timeseriesinsights-2017-02-28-preview-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema; tool names are snake case, for example `environments_get`.
3. Base URL: `https://management.azure.com`. The client adds the `api-version=2017-02-28-preview` query parameter to every request.
4. Authentication: OAuth 2.0 (`azure_auth`). Pass a bearer token as `token`, or a refresh function as `tokenProvider`.

## Operations (22)

- `Operations_List` - `GET /providers/Microsoft.TimeSeriesInsights/operations`: Lists all of the available Time Series Insights related operations.
- `Environments_ListBySubscription` - `GET /subscriptions/{subscriptionId}/providers/Microsoft.TimeSeriesInsights/environments`: Lists all the available environments within a subscription, irrespective of the resource groups.
- `Environments_ListByResourceGroup` - `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.TimeSeriesInsights/environments`: Lists all the available environments associated with the subscription and within the specified resource group.
- `Environments_Get` - `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.TimeSeriesInsights/environments/{environmentName}`: Gets the environment with the specified name in the specified subscription and resource group.
- `Environments_CreateOrUpdate` - `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.TimeSeriesInsights/environments/{environmentName}`: Create or update an environment in the specified subscription and resource group.
- `Environments_Delete` - `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.TimeSeriesInsights/environments/{environmentName}`: Deletes the environment with the specified name in the specified subscription and resource group.
- `Environments_Update` - `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.TimeSeriesInsights/environments/{environmentName}`: Updates the environment with the specified name in the specified subscription and resource group.
- `AccessPolicies_ListByEnvironment` - `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.TimeSeriesInsights/environments/{environmentName}/accessPolicies`: Lists all the available access policies associated with the environment.
- `AccessPolicies_Get` - `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.TimeSeriesInsights/environments/{environmentName}/accessPolicies/{accessPolicyName}`: Gets the access policy with the specified name in the specified environment.
- `AccessPolicies_CreateOrUpdate` - `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.TimeSeriesInsights/environments/{environmentName}/accessPolicies/{accessPolicyName}`: Create or update an access policy in the specified environment.
- `AccessPolicies_Delete` - `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.TimeSeriesInsights/environments/{environmentName}/accessPolicies/{accessPolicyName}`: Deletes the access policy with the specified name in the specified subscription, resource group, and environment.
- `AccessPolicies_Update` - `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.TimeSeriesInsights/environments/{environmentName}/accessPolicies/{accessPolicyName}`: Updates the access policy with the specified name in the specified subscription, resource group, and environment.
- `EventSources_ListByEnvironment` - `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.TimeSeriesInsights/environments/{environmentName}/eventSources`: Lists all the available event sources associated with the subscription and within the specified resource group and environment.
- `EventSources_Get` - `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.TimeSeriesInsights/environments/{environmentName}/eventSources/{eventSourceName}`: Gets the event source with the specified name in the specified environment.
- `EventSources_CreateOrUpdate` - `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.TimeSeriesInsights/environments/{environmentName}/eventSources/{eventSourceName}`: Create or update an event source under the specified environment.
- `EventSources_Delete` - `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.TimeSeriesInsights/environments/{environmentName}/eventSources/{eventSourceName}`: Deletes the event source with the specified name in the specified subscription, resource group, and environment.
- `EventSources_Update` - `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.TimeSeriesInsights/environments/{environmentName}/eventSources/{eventSourceName}`: Updates the event source with the specified name in the specified subscription, resource group, and environment.
- `ReferenceDataSets_ListByEnvironment` - `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.TimeSeriesInsights/environments/{environmentName}/referenceDataSets`: Lists all the available reference data sets associated with the subscription and within the specified resource group and environment.
- `ReferenceDataSets_Get` - `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.TimeSeriesInsights/environments/{environmentName}/referenceDataSets/{referenceDataSetName}`: Gets the reference data set with the specified name in the specified environment.
- `ReferenceDataSets_CreateOrUpdate` - `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.TimeSeriesInsights/environments/{environmentName}/referenceDataSets/{referenceDataSetName}`: Create or update a reference data set in the specified environment.
- `ReferenceDataSets_Delete` - `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.TimeSeriesInsights/environments/{environmentName}/referenceDataSets/{referenceDataSetName}`: Deletes the reference data set with the specified name in the specified subscription, resource group, and environment.
- `ReferenceDataSets_Update` - `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.TimeSeriesInsights/environments/{environmentName}/referenceDataSets/{referenceDataSetName}`: Updates the reference data set with the specified name in the specified subscription, resource group, and environment.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-timeseriesinsights-2017-02-28-preview-swagger/`.
