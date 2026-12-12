---
name: apisguru-apis-azure-com-network-networkwatcher-2017-11-01-b08d9
description: Call the NetworkManagementClient API (version 2017-11-01, 30 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-network-networkwatcher-2017-11-01-swagger. Use when a task mentions NetworkManagementClient or operations such as NetworkWatchersListAll, NetworkWatchersList, NetworkWatchersGet.
---

# NetworkManagementClient

<!-- orchid-docs: polished -->

## When to use this

Use it when you need to talk to the Azure Network Watcher API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

Trigger phrases that should bring you here:

- "List the network watchers in my subscription" or "in my resource group" → `networkWatchersListAll`, `networkWatchersList`.
- "Create, tag or delete a network watcher" → `networkWatchersCreateOrUpdate`, `networkWatchersUpdateTags`, `networkWatchersDelete`.
- "Which internet providers are available in this Azure region?" → `networkWatchersListAvailableProviders`.
- "How reachable is Azure from this country or city, and what is the latency?" → `networkWatchersGetAzureReachabilityReport`.
- "Can my VM reach this host and port?" or "check TCP connectivity" → `networkWatchersCheckConnectivity`.
- "Is this traffic allowed by the NSG (network security group)?" → `networkWatchersVerifyIPFlow`.
- "What is the next hop or route for this VM?" → `networkWatchersGetNextHop`.
- "Show the security group rules that apply to this VM" → `networkWatchersGetVMSecurityRules`.
- "Draw the network topology of this resource group" → `networkWatchersGetTopology`.
- "Turn flow logs on or off, or check their status" → `networkWatchersSetFlowLogConfiguration`, `networkWatchersGetFlowLogStatus`.
- "Troubleshoot this resource" or "get the last troubleshooting result" → `networkWatchersGetTroubleshooting`, `networkWatchersGetTroubleshootingResult`.
- "Start, stop, create, query or delete a connection monitor" → `connectionMonitorsCreateOrUpdate`, `connectionMonitorsStart`, `connectionMonitorsStop`, `connectionMonitorsQuery`, `connectionMonitorsDelete`.
- "Capture packets on this VM" or "check the capture status" → `packetCapturesCreate`, `packetCapturesGetStatus`, `packetCapturesStop`, `packetCapturesList`.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-network-networkwatcher-2017-11-01-swagger/src/client.ts`. Build it with `new OrchidClient(options)` or the `createClient(options)` factory. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-network-networkwatcher-2017-11-01-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema, and `createMcpServer(client)` groups them behind `listTools()` and `callTool(name, input)`.
3. Base URL: `https://management.azure.com`. Override it with the `baseUrl` option; the client refuses a different origin.
4. Authentication: OAuth 2.0 (`azureauth`). Pass the bearer token as `accessToken`.
5. Errors: non-2xx responses throw `ApiError`, which carries `status` and the parsed `body`. The client retries 429, 502, 503 and 504 up to `maxRetries` times (default 2) and honours `Retry-After`.

## Operations

All 30 operations are exposed. Each SDK method is camel case and its MCP tool is the same words in snake case (for example `networkWatchersGet` and `network_watchers_get`).

- `NetworkWatchersListAll` (MCP `network_watchers_list_all`) — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/networkWatchers`: Gets all network watchers by subscription.
- `NetworkWatchersList` (MCP `network_watchers_list`) — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers`: Gets all network watchers by resource group.
- `NetworkWatchersGet` (MCP `network_watchers_get`) — `GET …/networkWatchers/{networkWatcherName}`: Gets the specified network watcher by resource group.
- `NetworkWatchersCreateOrUpdate` (MCP `network_watchers_create_or_update`) — `PUT …/networkWatchers/{networkWatcherName}`: Creates or updates a network watcher.
- `NetworkWatchersDelete` (MCP `network_watchers_delete`) — `DELETE …/networkWatchers/{networkWatcherName}`: Deletes the specified network watcher resource.
- `NetworkWatchersUpdateTags` (MCP `network_watchers_update_tags`) — `PATCH …/networkWatchers/{networkWatcherName}`: Updates a network watcher tags.
- `NetworkWatchersListAvailableProviders` (MCP `network_watchers_list_available_providers`) — `POST …/availableProvidersList`: Lists all available internet service providers for a specified Azure region.
- `NetworkWatchersGetAzureReachabilityReport` (MCP `network_watchers_get_azure_reachability_report`) — `POST …/azureReachabilityReport`: Gets the relative latency score for internet service providers from a specified location to Azure regions.
- `NetworkWatchersSetFlowLogConfiguration` (MCP `network_watchers_set_flow_log_configuration`) — `POST …/configureFlowLog`: Configures flow log on a specified resource.
- `ConnectionMonitorsList` (MCP `connection_monitors_list`) — `GET …/connectionMonitors`: Lists all connection monitors for the specified Network Watcher.
- `ConnectionMonitorsGet` (MCP `connection_monitors_get`) — `GET …/connectionMonitors/{connectionMonitorName}`: Gets a connection monitor by name.
- `ConnectionMonitorsCreateOrUpdate` (MCP `connection_monitors_create_or_update`) — `PUT …/connectionMonitors/{connectionMonitorName}`: Create or update a connection monitor.
- `ConnectionMonitorsDelete` (MCP `connection_monitors_delete`) — `DELETE …/connectionMonitors/{connectionMonitorName}`: Deletes the specified connection monitor.
- `ConnectionMonitorsQuery` (MCP `connection_monitors_query`) — `POST …/connectionMonitors/{connectionMonitorName}/query`: Query a snapshot of the most recent connection states.
- `ConnectionMonitorsStart` (MCP `connection_monitors_start`) — `POST …/connectionMonitors/{connectionMonitorName}/start`: Starts the specified connection monitor.
- `ConnectionMonitorsStop` (MCP `connection_monitors_stop`) — `POST …/connectionMonitors/{connectionMonitorName}/stop`: Stops the specified connection monitor.
- `NetworkWatchersCheckConnectivity` (MCP `network_watchers_check_connectivity`) — `POST …/connectivityCheck`: Verifies the possibility of establishing a direct TCP connection from a virtual machine to a given endpoint.
- `NetworkWatchersVerifyIPFlow` (MCP `network_watchers_verify_ip_flow`) — `POST …/ipFlowVerify`: Verify IP flow from the specified VM to a location given the currently configured NSG rules.
- `NetworkWatchersGetNextHop` (MCP `network_watchers_get_next_hop`) — `POST …/nextHop`: Gets the next hop from the specified VM.
- `PacketCapturesList` (MCP `packet_captures_list`) — `GET …/packetCaptures`: Lists all packet capture sessions within the specified resource group.
- `PacketCapturesGet` (MCP `packet_captures_get`) — `GET …/packetCaptures/{packetCaptureName}`: Gets a packet capture session by name.
- `PacketCapturesCreate` (MCP `packet_captures_create`) — `PUT …/packetCaptures/{packetCaptureName}`: Create and start a packet capture on the specified VM.
- `PacketCapturesDelete` (MCP `packet_captures_delete`) — `DELETE …/packetCaptures/{packetCaptureName}`: Deletes the specified packet capture session.
- `PacketCapturesGetStatus` (MCP `packet_captures_get_status`) — `POST …/packetCaptures/{packetCaptureName}/queryStatus`: Query the status of a running packet capture session.
- `PacketCapturesStop` (MCP `packet_captures_stop`) — `POST …/packetCaptures/{packetCaptureName}/stop`: Stops a specified packet capture session.
- `NetworkWatchersGetFlowLogStatus` (MCP `network_watchers_get_flow_log_status`) — `POST …/queryFlowLogStatus`: Queries status of flow log on a specified resource.
- `NetworkWatchersGetTroubleshootingResult` (MCP `network_watchers_get_troubleshooting_result`) — `POST …/queryTroubleshootResult`: Get the last completed troubleshooting result on a specified resource.
- `NetworkWatchersGetVMSecurityRules` (MCP `network_watchers_get_vm_security_rules`) — `POST …/securityGroupView`: Gets the configured and effective security group rules on the specified VM.
- `NetworkWatchersGetTopology` (MCP `network_watchers_get_topology`) — `POST …/topology`: Gets the current network topology by resource group.
- `NetworkWatchersGetTroubleshooting` (MCP `network_watchers_get_troubleshooting`) — `POST …/troubleshoot`: Initiate troubleshooting on a specified resource.

In the paths above, `…` stands for `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}`.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-network-networkwatcher-2017-11-01-swagger/`.
