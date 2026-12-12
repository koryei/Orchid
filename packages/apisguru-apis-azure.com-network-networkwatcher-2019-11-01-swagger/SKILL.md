---
name: apisguru-apis-azure-com-network-networkwatcher-2019-11-01-bfedc
description: Call the NetworkManagementClient API (version 2019-11-01, 36 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-network-networkwatcher-2019-11-01-swagger. Use when a task mentions NetworkManagementClient or operations such as NetworkWatchersListAll, NetworkWatchersList, NetworkWatchersGet.
---

# NetworkManagementClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the NetworkManagementClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-network-networkwatcher-2019-11-01-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-network-networkwatcher-2019-11-01-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (25 of 36 shown)

- `NetworkWatchersListAll` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/networkWatchers`: Gets all network watchers by subscription.
- `NetworkWatchersList` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers`: Gets all network watchers by resource group.
- `NetworkWatchersGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}`: Gets the specified network watcher by resource group.
- `NetworkWatchersCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}`: Creates or updates a network watcher in the specified resource group.
- `NetworkWatchersDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}`: Deletes the specified network watcher resource.
- `NetworkWatchersUpdateTags` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}`: Updates a network watcher tags.
- `NetworkWatchersListAvailableProviders` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/availableProvidersList`: NOTE: This feature is currently in preview and still being tested for stability.
- `NetworkWatchersGetAzureReachabilityReport` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/azureReachabilityReport`: NOTE: This feature is currently in preview and still being tested for stability.
- `NetworkWatchersSetFlowLogConfiguration` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/configureFlowLog`: Configures flow log and traffic analytics (optional) on a specified resource.
- `ConnectionMonitorsList` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/connectionMonitors`: Lists all connection monitors for the specified Network Watcher.
- `ConnectionMonitorsGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/connectionMonitors/{connectionMonitorName}`: Gets a connection monitor by name.
- `ConnectionMonitorsCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/connectionMonitors/{connectionMonitorName}`: Create or update a connection monitor.
- `ConnectionMonitorsDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/connectionMonitors/{connectionMonitorName}`: Deletes the specified connection monitor.
- `ConnectionMonitorsUpdateTags` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/connectionMonitors/{connectionMonitorName}`: Update tags of the specified connection monitor.
- `ConnectionMonitorsQuery` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/connectionMonitors/{connectionMonitorName}/query`: Query a snapshot of the most recent connection states.
- `ConnectionMonitorsStart` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/connectionMonitors/{connectionMonitorName}/start`: Starts the specified connection monitor.
- `ConnectionMonitorsStop` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/connectionMonitors/{connectionMonitorName}/stop`: Stops the specified connection monitor.
- `NetworkWatchersCheckConnectivity` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/connectivityCheck`: Verifies the possibility of establishing a direct TCP connection from a virtual machine to a given…
- `FlowLogsList` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/flowLogs`: Lists all flow log resources for the specified Network Watcher.
- `FlowLogsGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/flowLogs/{flowLogName}`: Gets a flow log resource by name.
- `FlowLogsCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/flowLogs/{flowLogName}`: Create or update a flow log for the specified network security group.
- `FlowLogsDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/flowLogs/{flowLogName}`: Deletes the specified flow log resource.
- `NetworkWatchersVerifyIPFlow` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/ipFlowVerify`: Verify IP flow from the specified VM to a location given the currently configured NSG rules.
- `NetworkWatchersGetNetworkConfigurationDiagnostic` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/networkConfigurationDiagnostic`: Gets Network Configuration Diagnostic data to help customers understand and debug network behavior.
- `NetworkWatchersGetNextHop` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/nextHop`: Gets the next hop from the specified VM.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-network-networkwatcher-2019-11-01-swagger/`.
