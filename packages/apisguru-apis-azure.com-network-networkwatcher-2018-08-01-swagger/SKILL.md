---
name: apisguru-apis-azure-com-network-networkwatcher-2018-08-01-05b57
description: Call the NetworkManagementClient API (version 2018-08-01, 31 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-network-networkwatcher-2018-08-01-swagger. Use when a task mentions NetworkManagementClient or operations such as NetworkWatchersListAll, NetworkWatchersList, NetworkWatchersGet.
---

# NetworkManagementClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the NetworkManagementClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-network-networkwatcher-2018-08-01-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-network-networkwatcher-2018-08-01-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (25 of 31 shown)

- `NetworkWatchersListAll` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/networkWatchers`: Gets all network watchers by subscription.
- `NetworkWatchersList` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers`: Gets all network watchers by resource group.
- `NetworkWatchersGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}`: Gets the specified network watcher by resource group.
- `NetworkWatchersCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}`: Creates or updates a network watcher in the specified resource group.
- `NetworkWatchersDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}`: Deletes the specified network watcher resource.
- `NetworkWatchersUpdateTags` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}`: Updates a network watcher tags.
- `NetworkWatchersListAvailableProviders` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/availableProvidersList`: Lists all available internet service providers for a specified Azure region.
- `NetworkWatchersGetAzureReachabilityReport` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/azureReachabilityReport`: Gets the relative latency score for internet service providers from a specified location to Azure…
- `NetworkWatchersSetFlowLogConfiguration` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/configureFlowLog`: Configures flow log and traffic analytics (optional) on a specified resource.
- `ConnectionMonitorsList` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/connectionMonitors`: Lists all connection monitors for the specified Network Watcher.
- `ConnectionMonitorsGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/connectionMonitors/{connectionMonitorName}`: Gets a connection monitor by name.
- `ConnectionMonitorsCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/connectionMonitors/{connectionMonitorName}`: Create or update a connection monitor.
- `ConnectionMonitorsDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/connectionMonitors/{connectionMonitorName}`: Deletes the specified connection monitor.
- `ConnectionMonitorsQuery` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/connectionMonitors/{connectionMonitorName}/query`: Query a snapshot of the most recent connection states.
- `ConnectionMonitorsStart` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/connectionMonitors/{connectionMonitorName}/start`: Starts the specified connection monitor.
- `ConnectionMonitorsStop` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/connectionMonitors/{connectionMonitorName}/stop`: Stops the specified connection monitor.
- `NetworkWatchersCheckConnectivity` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/connectivityCheck`: Verifies the possibility of establishing a direct TCP connection from a virtual machine to a given…
- `NetworkWatchersVerifyIPFlow` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/ipFlowVerify`: Verify IP flow from the specified VM to a location given the currently configured NSG rules.
- `NetworkWatchersGetNetworkConfigurationDiagnostic` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/networkConfigurationDiagnostic`: Get network configuration diagnostic.
- `NetworkWatchersGetNextHop` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/nextHop`: Gets the next hop from the specified VM.
- `PacketCapturesList` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/packetCaptures`: Lists all packet capture sessions within the specified resource group.
- `PacketCapturesGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/packetCaptures/{packetCaptureName}`: Gets a packet capture session by name.
- `PacketCapturesCreate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/packetCaptures/{packetCaptureName}`: Create and start a packet capture on the specified VM.
- `PacketCapturesDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/packetCaptures/{packetCaptureName}`: Deletes the specified packet capture session.
- `PacketCapturesGetStatus` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/packetCaptures/{packetCaptureName}/queryStatus`: Query the status of a running packet capture session.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-network-networkwatcher-2018-08-01-swagger/`.
