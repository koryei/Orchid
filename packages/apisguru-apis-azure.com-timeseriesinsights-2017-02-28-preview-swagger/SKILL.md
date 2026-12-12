---
name: apisguru-apis-azure-com-timeseriesinsights-2017-02-28-prev-e5105
description: Call the TimeSeriesInsightsClient API (version 2017-02-28-preview, 22 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-timeseriesinsights-2017-02-28-preview-swagger. Use when a task mentions TimeSeriesInsightsClient or operations such as OperationsList, EnvironmentsListBySubscription, EnvironmentsListByResourceGroup.
---

# TimeSeriesInsightsClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the TimeSeriesInsightsClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-timeseriesinsights-2017-02-28-preview-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-timeseriesinsights-2017-02-28-preview-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (22)

- `OperationsList` — `GET /providers/Microsoft.TimeSeriesInsights/operations`: Lists all of the available Time Series Insights related operations.
- `EnvironmentsListBySubscription` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.TimeSeriesInsights/environments`: Lists all the available environments within a subscription, irrespective of the resource groups.
- `EnvironmentsListByResourceGroup` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.TimeSeriesInsights/environments`: Lists all the available environments associated with the subscription and within the specified…
- `EnvironmentsGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.TimeSeriesInsights/environments/{environmentName}`: Gets the environment with the specified name in the specified subscription and resource group.
- `EnvironmentsCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.TimeSeriesInsights/environments/{environmentName}`: Create or update an environment in the specified subscription and resource group.
- `EnvironmentsDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.TimeSeriesInsights/environments/{environmentName}`: Deletes the environment with the specified name in the specified subscription and resource group.
- `EnvironmentsUpdate` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.TimeSeriesInsights/environments/{environmentName}`: Updates the environment with the specified name in the specified subscription and resource group.
- `AccessPoliciesListByEnvironment` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.TimeSeriesInsights/environments/{environmentName}/accessPolicies`: Lists all the available access policies associated with the environment.
- `AccessPoliciesGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.TimeSeriesInsights/environments/{environmentName}/accessPolicies/{accessPolicyName}`: Gets the access policy with the specified name in the specified environment.
- `AccessPoliciesCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.TimeSeriesInsights/environments/{environmentName}/accessPolicies/{accessPolicyName}`: Create or update an access policy in the specified environment.
- `AccessPoliciesDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.TimeSeriesInsights/environments/{environmentName}/accessPolicies/{accessPolicyName}`: Deletes the access policy with the specified name in the specified subscription, resource group…
- `AccessPoliciesUpdate` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.TimeSeriesInsights/environments/{environmentName}/accessPolicies/{accessPolicyName}`: Updates the access policy with the specified name in the specified subscription, resource group…
- `EventSourcesListByEnvironment` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.TimeSeriesInsights/environments/{environmentName}/eventSources`: Lists all the available event sources associated with the subscription and within the specified…
- `EventSourcesGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.TimeSeriesInsights/environments/{environmentName}/eventSources/{eventSourceName}`: Gets the event source with the specified name in the specified environment.
- `EventSourcesCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.TimeSeriesInsights/environments/{environmentName}/eventSources/{eventSourceName}`: Create or update an event source under the specified environment.
- `EventSourcesDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.TimeSeriesInsights/environments/{environmentName}/eventSources/{eventSourceName}`: Deletes the event source with the specified name in the specified subscription, resource group…
- `EventSourcesUpdate` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.TimeSeriesInsights/environments/{environmentName}/eventSources/{eventSourceName}`: Updates the event source with the specified name in the specified subscription, resource group…
- `ReferenceDataSetsListByEnvironment` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.TimeSeriesInsights/environments/{environmentName}/referenceDataSets`: Lists all the available reference data sets associated with the subscription and within the…
- `ReferenceDataSetsGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.TimeSeriesInsights/environments/{environmentName}/referenceDataSets/{referenceDataSetName}`: Gets the reference data set with the specified name in the specified environment.
- `ReferenceDataSetsCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.TimeSeriesInsights/environments/{environmentName}/referenceDataSets/{referenceDataSetName}`: Create or update a reference data set in the specified environment.
- `ReferenceDataSetsDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.TimeSeriesInsights/environments/{environmentName}/referenceDataSets/{referenceDataSetName}`: Deletes the reference data set with the specified name in the specified subscription, resource…
- `ReferenceDataSetsUpdate` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.TimeSeriesInsights/environments/{environmentName}/referenceDataSets/{referenceDataSetName}`: Updates the reference data set with the specified name in the specified subscription, resource…

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-timeseriesinsights-2017-02-28-preview-swagger/`.
