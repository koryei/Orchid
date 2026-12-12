---
name: apisguru-apis-azure-com-network-networkwatcher-2016-12-01-fd48f
description: Call the NetworkManagementClient API (version 2016-12-01, 19 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-network-networkwatcher-2016-12-01-swagger. Use when a task mentions NetworkManagementClient or operations such as NetworkWatchersListAll, NetworkWatchersList, NetworkWatchersGet.
---

# NetworkManagementClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when a task involves Azure Network Watcher in a subscription or resource group and you want a typed, dependency-free client, or ready-made MCP tools, instead of writing HTTP calls by hand.

Concrete requests that should trigger it:

- "List the network watchers in subscription `<id>`." → `network_watchers_list_all` / `listAllNetworkWatchers`.
- "Which watchers exist in resource group `rg-network`?" → `network_watchers_list` / `listNetworkWatchers`.
- "Inspect, create or delete watcher `watcher-eastus`." → `network_watchers_get`, `network_watchers_create_or_update`, `network_watchers_delete`.
- "Start a packet capture on this VM, then check it or stop it." → `packet_captures_create`, `packet_captures_get_status`, `packet_captures_stop`, `packet_captures_delete`, plus `packet_captures_list` and `packet_captures_get`.
- "Is traffic from this VM allowed to that address?" → `network_watchers_verify_ip_flow`.
- "Where does traffic from this VM go next?" → `network_watchers_get_next_hop`.
- "Turn flow logging on for this resource, or check whether it is on." → `network_watchers_set_flow_log_configuration`, `network_watchers_get_flow_log_status`.
- "Show the effective security group rules on this VM." → `network_watchers_get_vm_security_rules`.
- "Map the network topology of this resource group." → `network_watchers_get_topology`.
- "Troubleshoot this resource, then fetch the result." → `network_watchers_get_troubleshooting`, `network_watchers_get_troubleshooting_result`.

Do not use it for other Azure services. This package covers only the `Microsoft.Network/networkWatchers` API at version 2016-12-01.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-network-networkwatcher-2016-12-01-swagger/src/client.ts`. Build it with `new NetworkWatcherClient({ token })` or `createClient({ token })`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-network-networkwatcher-2016-12-01-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema; `createMcpServer(client)` gives you `listTools()` and `callTool(name, input)`.
3. Base URL: `https://management.azure.com`. The client appends `api-version=2016-12-01` to every request.
4. Authentication: OAuth 2.0 (`azureauth`). Obtain a bearer token from Azure Active Directory and pass it as `token`; the client sends `Authorization: Bearer <token>`.
5. Path parameters are plain strings: `subscriptionId`, `resourceGroupName`, `networkWatcherName`, `packetCaptureName`. Empty or traversal-like values are rejected before a request is sent.

## Operations (19)

The operation id is the OpenAPI id; the SDK method is in parentheses, and the MCP tool name is that id in snake case (`NetworkWatchers_ListAll` → `network_watchers_list_all`).

- `NetworkWatchers_ListAll` (`listAllNetworkWatchers`) — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/networkWatchers`: Gets all network watchers by subscription.
- `NetworkWatchers_List` (`listNetworkWatchers`) — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers`: Gets all network watchers by resource group.
- `NetworkWatchers_Get` (`getNetworkWatcher`) — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}`: Gets the specified network watcher by resource group.
- `NetworkWatchers_CreateOrUpdate` (`createOrUpdateNetworkWatcher`) — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}`: Creates or updates a network watcher in the specified resource group.
- `NetworkWatchers_Delete` (`deleteNetworkWatcher`) — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}`: Deletes the specified network watcher resource.
- `NetworkWatchers_SetFlowLogConfiguration` (`setFlowLogConfiguration`) — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/configureFlowLog`: Configures flow log on a specified resource.
- `NetworkWatchers_VerifyIPFlow` (`verifyIpFlow`) — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/ipFlowVerify`: Verify IP flow from the specified VM to a location given the currently configured NSG rules.
- `NetworkWatchers_GetNextHop` (`getNextHop`) — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/nextHop`: Gets the next hop from the specified VM.
- `PacketCaptures_List` (`listPacketCaptures`) — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/packetCaptures`: Lists all packet capture sessions within the specified resource group.
- `PacketCaptures_Get` (`getPacketCapture`) — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/packetCaptures/{packetCaptureName}`: Gets a packet capture session by name.
- `PacketCaptures_Create` (`createPacketCapture`) — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/packetCaptures/{packetCaptureName}`: Create and start a packet capture on the specified VM.
- `PacketCaptures_Delete` (`deletePacketCapture`) — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/packetCaptures/{packetCaptureName}`: Deletes the specified packet capture session.
- `PacketCaptures_GetStatus` (`getPacketCaptureStatus`) — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/packetCaptures/{packetCaptureName}/queryStatus`: Query the status of a running packet capture session.
- `PacketCaptures_Stop` (`stopPacketCapture`) — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/packetCaptures/{packetCaptureName}/stop`: Stops a specified packet capture session.
- `NetworkWatchers_GetFlowLogStatus` (`getFlowLogStatus`) — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/queryFlowLogStatus`: Queries status of flow log on a specified resource.
- `NetworkWatchers_GetTroubleshootingResult` (`getTroubleshootingResult`) — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/queryTroubleshootResult`: Get the last completed troubleshooting result on a specified resource
- `NetworkWatchers_GetVMSecurityRules` (`getVmSecurityRules`) — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/securityGroupView`: Gets the configured and effective security group rules on the specified VM.
- `NetworkWatchers_GetTopology` (`getTopology`) — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/topology`: Gets the current network topology by resource group.
- `NetworkWatchers_GetTroubleshooting` (`getTroubleshooting`) — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/troubleshoot`: Initiate troubleshooting on a specified resource

## What to expect back

Calls return the parsed JSON body as typed objects, such as `NetworkWatcherListResult`, `PacketCaptureResult` or `Topology`. Non-2xx responses throw `ApiError` with `status` and `body`; through MCP they come back as `isError: true` with the status in the text. Malformed JSON in a successful response is an `ApiError` too.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-network-networkwatcher-2016-12-01-swagger/`.
