---
name: apisguru-apis-azure-com-network-networkwatcher-2018-08-01-05b57
description: Call the Azure Network Watcher API (NetworkManagementClient, version 2018-08-01, 31 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-network-networkwatcher-2018-08-01-swagger. Use when a task mentions NetworkManagementClient or operations such as NetworkWatchers_ListAll, NetworkWatchers_List, NetworkWatchers_Get.
---

# NetworkManagementClient

<!-- orchid-docs: polished -->

## When to use this

Reach for this package when a task involves Azure Network Watcher: virtual network diagnostics,
packet capture, connection monitoring, flow logs, topology, or next-hop and connectivity checks.
It gives you a typed, dependency-free client and ready-made MCP tools, so you do not have to
write HTTP calls by hand.

Example requests that map to this package:

- "List every network watcher in my subscription." → `networkWatchersListAll`
- "Which internet providers are available in this Azure region?" → `networkWatchersListAvailableProviders`
- "Can this VM reach port 443 on that host?" → `networkWatchersCheckConnectivity`
- "Is this traffic allowed by my network security group rules?" → `networkWatchersVerifyIPFlow`
- "Start a packet capture on this VM." → `packetCapturesCreate`
- "Is my packet capture still running?" → `packetCapturesGetStatus`
- "Show me the connection states of this connection monitor." → `connectionMonitorsQuery`
- "What is the topology of this resource group?" → `networkWatchersGetTopology`
- "Where does this VM's traffic go next?" → `networkWatchersGetNextHop`

If the task is about a different Azure service, this package is probably not the right one.

## How to use it

1. SDK: the client lives in `src/client.ts`. Create it with `new OrchidClient(options)` or `createClient(options)`, then call one method per operation. `SDK_ENDPOINTS` lists every operation as `{ method, path, operationId }`.
2. MCP: the tools live in `src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict Zod input schema, and `createMcpServer(client)` builds a server with `listTools()` and `callTool(name, input)`. Tool names are snake_case versions of the operation, for example `network_watchers_check_connectivity`.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 `azure_auth` (Azure Active Directory). Pass the bearer token as `accessToken`; the client sends it as an `Authorization: Bearer` header.
5. Path parameters: every operation needs `subscriptionId` and `resourceGroupName` and `networkWatcherName`, plus `connectionMonitorName` or `packetCaptureName` for the nested ones. Operations with a request body take a `body` field in the same object.

```ts
import { createClient } from "@orchid/apisguru-apis-azure.com-network-networkwatcher-2018-08-01-swagger";

const client = createClient({ accessToken: process.env.AZURE_ACCESS_TOKEN });
const monitors = await client.connectionMonitorsList({
  subscriptionId: "subid",
  resourceGroupName: "rg1",
  networkWatcherName: "nw1",
});
```

## Operations (31)

Paths are relative to `https://management.azure.com`.

- `NetworkWatchers_ListAll` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/networkWatchers`: Gets all network watchers by subscription.
- `NetworkWatchers_List` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers`: Gets all network watchers by resource group.
- `NetworkWatchers_Get` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}`: Gets the specified network watcher by resource group.
- `NetworkWatchers_CreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}`: Creates or updates a network watcher in the specified resource group.
- `NetworkWatchers_Delete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}`: Deletes the specified network watcher resource.
- `NetworkWatchers_UpdateTags` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}`: Updates a network watcher tags.
- `NetworkWatchers_ListAvailableProviders` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/availableProvidersList`: Lists all available internet service providers for a specified Azure region.
- `NetworkWatchers_GetAzureReachabilityReport` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/azureReachabilityReport`: Gets the relative latency score for internet service providers from a specified location to Azure regions.
- `NetworkWatchers_SetFlowLogConfiguration` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/configureFlowLog`: Configures flow log and traffic analytics (optional) on a specified resource.
- `ConnectionMonitors_List` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/connectionMonitors`: Lists all connection monitors for the specified Network Watcher.
- `ConnectionMonitors_Get` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/connectionMonitors/{connectionMonitorName}`: Gets a connection monitor by name.
- `ConnectionMonitors_CreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/connectionMonitors/{connectionMonitorName}`: Create or update a connection monitor.
- `ConnectionMonitors_Delete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/connectionMonitors/{connectionMonitorName}`: Deletes the specified connection monitor.
- `ConnectionMonitors_Query` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/connectionMonitors/{connectionMonitorName}/query`: Query a snapshot of the most recent connection states.
- `ConnectionMonitors_Start` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/connectionMonitors/{connectionMonitorName}/start`: Starts the specified connection monitor.
- `ConnectionMonitors_Stop` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/connectionMonitors/{connectionMonitorName}/stop`: Stops the specified connection monitor.
- `NetworkWatchers_CheckConnectivity` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/connectivityCheck`: Verifies the possibility of establishing a direct TCP connection from a virtual machine to a given endpoint.
- `NetworkWatchers_VerifyIPFlow` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/ipFlowVerify`: Verify IP flow from the specified VM to a location given the currently configured NSG rules.
- `NetworkWatchers_GetNetworkConfigurationDiagnostic` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/networkConfigurationDiagnostic`: Get network configuration diagnostic.
- `NetworkWatchers_GetNextHop` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/nextHop`: Gets the next hop from the specified VM.
- `PacketCaptures_List` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/packetCaptures`: Lists all packet capture sessions within the specified resource group.
- `PacketCaptures_Get` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/packetCaptures/{packetCaptureName}`: Gets a packet capture session by name.
- `PacketCaptures_Create` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/packetCaptures/{packetCaptureName}`: Create and start a packet capture on the specified VM.
- `PacketCaptures_Delete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/packetCaptures/{packetCaptureName}`: Deletes the specified packet capture session.
- `PacketCaptures_GetStatus` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/packetCaptures/{packetCaptureName}/queryStatus`: Query the status of a running packet capture session.
- `PacketCaptures_Stop` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/packetCaptures/{packetCaptureName}/stop`: Stops a specified packet capture session.
- `NetworkWatchers_GetFlowLogStatus` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/queryFlowLogStatus`: Queries status of flow log and traffic analytics (optional) on a specified resource.
- `NetworkWatchers_GetTroubleshootingResult` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/queryTroubleshootResult`: Get the last completed troubleshooting result on a specified resource.
- `NetworkWatchers_GetVMSecurityRules` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/securityGroupView`: Gets the configured and effective security group rules on the specified VM.
- `NetworkWatchers_GetTopology` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/topology`: Gets the current network topology by resource group.
- `NetworkWatchers_GetTroubleshooting` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkWatchers/{networkWatcherName}/troubleshoot`: Initiate troubleshooting on a specified resource.

## Things to watch

- A failed call throws `ApiError` with `status` and `body`. MCP tool handlers return `isError: true` with the status and message as text instead of throwing.
- `429`, `502`, `503`, `504` and network errors are retried (2 times by default). Other 4xx errors are not.
- Several operations return `void` because the API answers `202 Accepted` or `204 No Content`: the deletes, the connection monitor start and stop, and the packet capture stop.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-network-networkwatcher-2018-08-01-swagger/`.
