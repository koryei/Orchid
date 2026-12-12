---
name: apisguru-apis-azure-com-frontdoor-networkexperiment-2019-1-bf815
description: Call the NetworkExperiments API (version 2019-11-01, 14 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-frontdoor-networkexperiment-2019-11-01-swagger. Use when a task mentions NetworkExperiments or operations such as NetworkExperimentProfilesList, NetworkExperimentProfilesListByResourceGroup, NetworkExperimentProfilesGet.
---

# NetworkExperiments

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the NetworkExperiments API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-frontdoor-networkexperiment-2019-11-01-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-frontdoor-networkexperiment-2019-11-01-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (14)

- `NetworkExperimentProfilesList` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/NetworkExperimentProfiles`: Gets a list of Network Experiment Profiles under a subscription
- `NetworkExperimentProfilesListByResourceGroup` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/NetworkExperimentProfiles`: Gets a list of Network Experiment Profiles within a resource group under a subscription
- `NetworkExperimentProfilesGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/NetworkExperimentProfiles/{profileName}`: Gets an NetworkExperiment Profile by ProfileName
- `NetworkExperimentProfilesCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/NetworkExperimentProfiles/{profileName}`: Creates an NetworkExperiment Profile
- `NetworkExperimentProfilesDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/NetworkExperimentProfiles/{profileName}`: Deletes an NetworkExperiment Profile by ProfileName
- `NetworkExperimentProfilesUpdate` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/NetworkExperimentProfiles/{profileName}`: Updates an NetworkExperimentProfiles by NetworkExperimentProfile name
- `ExperimentsListByProfile` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/NetworkExperimentProfiles/{profileName}/Experiments`: Gets a list of Experiments
- `ExperimentsGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/NetworkExperimentProfiles/{profileName}/Experiments/{experimentName}`: Gets an Experiment by ExperimentName
- `ExperimentsCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/NetworkExperimentProfiles/{profileName}/Experiments/{experimentName}`: Creates or updates an Experiment
- `ExperimentsDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/NetworkExperimentProfiles/{profileName}/Experiments/{experimentName}`: Deletes an Experiment
- `ExperimentsUpdate` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/NetworkExperimentProfiles/{profileName}/Experiments/{experimentName}`: Updates an Experiment by Experiment id
- `ReportsGetLatencyScorecards` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/NetworkExperimentProfiles/{profileName}/Experiments/{experimentName}/LatencyScorecard`: Gets a Latency Scorecard for a given Experiment
- `ReportsGetTimeseries` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/NetworkExperimentProfiles/{profileName}/Experiments/{experimentName}/Timeseries`: Gets a Timeseries for a given Experiment
- `PreconfiguredEndpointsList` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/NetworkExperimentProfiles/{profileName}/PreconfiguredEndpoints`: Gets a list of Preconfigured Endpoints

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-frontdoor-networkexperiment-2019-11-01-swagger/`.
